import express from "express";
import db from "../utils/database.js";
import { isAuth } from "../utils/auth-middleware.js";

const router = express.Router();


router.get("/cart", isAuth, (req, res, next) => {
  if (!req.session.cart) {
    req.session.cart = [];
  }

  const cartItems = req.session.cart;

  let itemsTotal = 0;

  for (let i = 0; i < cartItems.length; i++) {
    const item = cartItems[i];
    itemsTotal = itemsTotal + (item.price * item.quantity);
  }

  let deliveryCost = 0;
  if (cartItems.length > 0) {
    deliveryCost = 3;   
  }

  const orderTotal = itemsTotal + deliveryCost;

  res.render("cart", {
    pageTitle: "Your Cart",
    cartItems: cartItems,
    itemsTotal: itemsTotal,
    deliveryCost: deliveryCost,
    orderTotal: orderTotal,
    isAuthenticated: req.session.isLoggedIn,
    userRole: req.session.userRole,
    errorMessage: null
  });
});

router.post("/add", isAuth, (req, res, next) => {
  const productId = req.body.productId;

  if (!productId) {
    return res.redirect("/shops/shop");
  }

  if (!req.session.cart) {
    req.session.cart = [];
  }

  db.execute(
    "SELECT product_id, name, price, image_url, requires_prescription FROM products WHERE product_id = ?",
    [productId]
  )
    .then((results) => {
      const product = results[0][0];

      if (!product) {
        return res.redirect("/shops/shop");
      }

      let found = false;

      for (let i = 0; i < req.session.cart.length; i++) {
        if (req.session.cart[i].product_id == product.product_id) {
          req.session.cart[i].quantity = req.session.cart[i].quantity + 1;
          found = true;
          break;
        }
      }

      if (!found) {
        req.session.cart.push({
          product_id: product.product_id,
          name: product.name,
          price: product.price,
          image_url: product.image_url,
          category_name: "",
          requires_prescription: product.requires_prescription,
          quantity: 1,                      
        });
      }

      res.redirect("/shops/shop");
    })
    .catch((err) => {
      console.log(err);
      res.redirect("/shops/shop");
    });
});
router.post("/add-from-index", isAuth, (req, res, next) => {
  const productId = req.body.productId;

  if (!productId) {
    return res.redirect("/shops/shop");
  }

  if (!req.session.cart) {
    req.session.cart = [];
  }

  db.execute(
    "SELECT product_id, name, price, image_url, requires_prescription FROM products WHERE product_id = ?",
    [productId]
  )
    .then((results) => {
      const product = results[0][0];

      if (!product) {
        return res.redirect("/shops/shop");
      }

      let found = false;

      for (let i = 0; i < req.session.cart.length; i++) {
        if (req.session.cart[i].product_id == product.product_id) {
          req.session.cart[i].quantity = req.session.cart[i].quantity + 1;
          found = true;
          break;
        }
      }

      if (!found) {
        req.session.cart.push({
          product_id: product.product_id,
          name: product.name,
          price: product.price,
          image_url: product.image_url,
          category_name: "",
          requires_prescription: product.requires_prescription,
          quantity: 1,                      
        });
      }

      res.redirect("/shops/index");
    })
    .catch((err) => {
      console.log(err);
      res.redirect("/shops/index");
    });
});
router.post("/update-quantity", isAuth, (req, res, next) => {
  const productId = req.body.product_id;
  let quantity =req.body.quantity;

  if (!productId) {
    return res.redirect("/carts/cart");
  }

  if (!req.session.cart) {
    req.session.cart = [];
  }

  if (!quantity || quantity < 1) {
    quantity = 1;
  }

  const cart = req.session.cart;

  for (let i = 0; i < cart.length; i++) {
    if (cart[i].product_id == productId) {
      cart[i].quantity = quantity;   
      break;
    }
  }

 req.session.save(function (err) {
    if (err) {
      console.log("Session save error after update:", err);
    }
    res.redirect("/carts/cart");
  });
});

router.post("/remove", isAuth, (req, res, next) => {

  const productId = req.body.product_id;

  if (!req.session.cart) {
    req.session.cart = [];
  }

  const newCart = [];

  for (let i = 0; i < req.session.cart.length; i++) {
    if (req.session.cart[i].product_id != productId) {
      newCart.push(req.session.cart[i]);
    }
  }

  req.session.cart = newCart;
  req.session.save(function (err) {
    if (err) {
      console.log("Session save error after update:", err);
    }
    res.redirect("/carts/cart");
  });
});

export default router;
