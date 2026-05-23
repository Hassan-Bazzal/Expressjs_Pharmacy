import express from "express";
import db from "../utils/database.js";
import { isAuth, isAdminOrPharmacist } from "../utils/auth-middleware.js";

const router = express.Router();

router.get("/myorders", isAuth, (req, res, next) => {
  const userId = req.session.currentUserId;

  if (!userId) {
    return res.redirect("/auth/login");
  }

  db.execute(
    `SELECT 
        o.order_id,
        o.total_price,
        o.status,
        o.order_date,
        DATE_FORMAT(o.order_date, '%d/%m/%Y %H:%i') AS formatted_date,
        GROUP_CONCAT(p.name SEPARATOR ', ') AS items_list
     FROM orders o
     LEFT JOIN order_items oi ON o.order_id = oi.order_id
     LEFT JOIN products p ON oi.product_id = p.product_id
     WHERE o.user_id = ?
     GROUP BY o.order_id
     ORDER BY o.order_date DESC`,
    [userId]
  )
    .then((results) => {
      const orders = results[0];

      res.render("myorders", {
        pageTitle: "My Orders",
        isAuthenticated: req.session.isLoggedIn,
        userRole: req.session.userRole,
        orders: orders,
        errorMessage: null
      });
    })
    .catch((err) => {
      console.log("Error loading orders:", err);
      res.status(500).render("myorders", {
        pageTitle: "My Orders",
        isAuthenticated: req.session.isLoggedIn,
        userRole: req.session.userRole,
        orders: [],
        errorMessage: "Failed to load your orders."
      });
    });
});

router.post("/start-checkout", isAuth, (req, res, next) => {

  if (!req.session.cart || req.session.cart.length === 0) {
    return res.redirect("/carts/cart");
  }

  const cartItems = req.session.cart;

  let hasPrescription = false;

  for (let i = 0; i < cartItems.length; i++) {
    if (cartItems[i].requires_prescription == 1) {
      hasPrescription = true;
      break;
    }
  }

  if (hasPrescription) {
    
    return res.redirect("/prescriptions/upload");
  }

  
  res.redirect("/orders/checkout");
});
router.get("/checkout", isAuth, (req, res, next) => {

  if (!req.session.cart || req.session.cart.length === 0) {
    
    return res.redirect("/carts/cart");
  }

  const cartItems = req.session.cart;

  let itemsTotal = 0;
  for (let i = 0; i < cartItems.length; i++) {
    itemsTotal = itemsTotal + (cartItems[i].price * cartItems[i].quantity);
  }

  let deliveryCost = 0;
  if (cartItems.length > 0) {
    deliveryCost = 3;   
  }

  const orderTotal = itemsTotal + deliveryCost;

  res.render("checkout", {
    pageTitle: "Checkout",
    isAuthenticated: req.session.isLoggedIn,
    userRole: req.session.userRole,
    cartItems: cartItems,
    itemsTotal: itemsTotal,
    deliveryCost: deliveryCost,
    orderTotal: orderTotal,
    errorMessage: null
  });
});

router.post("/start-checkout", (req, res) => {
  const cart = req.session.cart || [];

  const hasRx = cart.some(item => item.requires_prescription === 1);

  if (hasRx) {
    return res.redirect("/prescriptions/upload");
  } else {
    return res.redirect("/orders/checkout");
  }
});
router.post("/place-order", isAuth, (req, res, next) => {

  
  if (!req.session.cart || req.session.cart.length === 0) {
    return res.redirect("/carts/cart");
  }

  const cartItems = req.session.cart;
  const fullName = req.body.fullName;
  const phone = req.body.phone;
  const email = req.body.email; 
  const city = req.body.city;
  const area = req.body.area;
  const address = req.body.address;
  const notes = req.body.notes || "";

  let paymentMethod = req.body.payment; 
  if (paymentMethod === "cod") {
    paymentMethod = "CashOnDelivery";
  } else {
    paymentMethod = "CardOnDelivery";
  }

  
  let itemsTotal = 0;
  for (let i = 0; i < cartItems.length; i++) {
    itemsTotal = itemsTotal + (cartItems[i].price * cartItems[i].quantity);
  }

  let deliveryCost = 0;
  if (cartItems.length > 0) {
    deliveryCost = 3;
  }

  const totalPrice = itemsTotal + deliveryCost;

  
  const userId = req.session.currentUserId || req.session.userId;

  if (!userId) {
    return res.redirect("/auth/login");
  }

  
  db.execute(
  "INSERT INTO orders (user_id, total_price, status, payment_method, full_name, phone, city, area, address, notes) VALUES (?, ?, 'Pending', ?, ?, ?, ?, ?, ?, ?)",
  [userId, totalPrice, paymentMethod, fullName, phone, city, area, address, notes]
)
  .then((results) => {
    const orderResult = results[0];
    const orderId = orderResult.insertId;

    const promises = [];

    for (let i = 0; i < cartItems.length; i++) {
      const item = cartItems[i];
      const subtotal = item.price * item.quantity;

      
      const p = db.execute(
        "INSERT INTO order_items (order_id, product_id, quantity, unit_price, subtotal) VALUES (?, ?, ?, ?, ?)",
        [orderId, item.product_id, item.quantity, item.price, subtotal]
      )
        .then(() => {
          // 2) update product stock
          return db.execute(
            "UPDATE products SET stock = stock - ? WHERE product_id = ?",
            [item.quantity, item.product_id]
          );
        });

      promises.push(p);
    }

    return Promise.all(promises).then(() => {
      // clear cart after everything is done
      req.session.cart = [];

      req.session.save(function (err) {
        if (err) {
          console.log("Session save error after placing order:", err);
        }

        res.redirect("/orders/confirmation");
      });
    });
  })
  .catch((err) => {
    console.log("Error placing order:", err);
    res.redirect("/carts/cart");
  });
});

router.get("/confirmation", isAuth, (req, res, next) => {
  res.render("order-confirmation", {
    pageTitle: "Order Placed",
    isAuthenticated: req.session.isLoggedIn,
    userRole: req.session.userRole
  });
});

router.get("/orderdetails/:orderId", isAuth, (req, res, next) => {
  const orderId = req.params.orderId;
  const userId = req.session.currentUserId;

  if (!userId) {
    return res.redirect("/auth/login");
  }

  
  db.execute(
    `SELECT 
        order_id,
        total_price,
        status,
        order_date,
        full_name,
        phone,
        city,
        payment_method,
        area,
        address,
        notes,
        DATE_FORMAT(order_date, '%d/%m/%Y %H:%i') AS formatted_date
     FROM orders
     WHERE order_id = ? AND user_id = ?`,
    [orderId, userId]
  )
    .then((results) => {
      const rows = results[0];

      if (rows.length === 0) {
        // no such order for this user
        return res.redirect("/orders/myorders");
      }

      const order = rows[0];

      // 2) Get the items of this order
      return db
        .execute(
          `SELECT 
             oi.product_id,
             oi.quantity,
             oi.unit_price,
             oi.subtotal,
             p.name,
             p.image_url
           FROM order_items oi
           JOIN products p ON oi.product_id = p.product_id
           WHERE oi.order_id = ?`,
          [orderId]
        )
        .then((itemResults) => {
          const items = itemResults[0];

          res.render("orderdetails", {
            pageTitle: "Order Details",
            isAuthenticated: req.session.isLoggedIn,
            userRole: req.session.userRole,
            order: order,
            items: items,
            errorMessage: null,
          });
        });
    })
    .catch((err) => {
      console.log("Error loading order details:", err);
      res.status(500).render("orderdetails", {
        pageTitle: "Order Details",
        isAuthenticated: req.session.isLoggedIn,
        userRole: req.session.userRole,
        order: null,
        items: [],
        errorMessage: "Failed to load order details.",
      });
    });
});

export default router;

