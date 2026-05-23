import express from "express";
import db from "../utils/database.js";
import { isAdmin, isAdminOrPharmacist, isPharmacist } from "../utils/auth-middleware.js";
import { deleteFile } from "../utils/file.js";
import e from "express";
const router = express.Router();



router.get("/admin-dashboard", isAdminOrPharmacist, (req, res, next) => {
  // all queries in parallel
  const totalOrdersQuery = db.execute(`
    SELECT COUNT(*) AS totalOrders
    FROM orders
  `);

  const pendingOrdersQuery = db.execute(`
    SELECT COUNT(*) AS pendingOrders
    FROM orders
    WHERE status = 'Pending'
  `);

  const registeredUsersQuery = db.execute(`
    SELECT COUNT(*) AS registeredUsers
    FROM users
    WHERE role = 'customer'
  `);

  // low stock count (you can change the threshold 5 if you want)
  const lowStockCountQuery = db.execute(`
    SELECT COUNT(*) AS lowStockCount
    FROM products
    WHERE stock <= 5
  `);

  // recent orders table (last 4)
  const recentOrdersQuery = db.execute(`
    SELECT 
      o.order_id,
      u.name AS user_name,
      DATE_FORMAT(o.order_date, '%d/%m/%Y') AS order_date,
      o.total_price,
      o.status
    FROM orders o
    JOIN users u ON o.user_id = u.user_id
    ORDER BY o.order_date DESC
    LIMIT 4
  `);

  // low stock products table (top 5)
  const lowStockProductsQuery = db.execute(`
    SELECT
      p.product_id,
      p.name AS product_name,
      c.name AS category,
      p.stock,
      p.requires_prescription
    FROM products p
    JOIN categories c ON p.category_id = c.category_id
    WHERE p.stock <= 5
    ORDER BY p.stock ASC
    LIMIT 5
  `);

  // latest prescriptions table (last 3)
  const latestPrescriptionsQuery = db.execute(`
    SELECT
      pr.id,
      u.name AS user_name,
      DATE_FORMAT(pr.created_at, '%d/%m/%Y') AS uploaded_at,
      pr.status,
      pr.pharmacist_comment AS related_medicine
    FROM prescriptions pr
    JOIN users u ON pr.user_id = u.user_id
    ORDER BY pr.created_at DESC
    LIMIT 3
  `);

  Promise.all([
    totalOrdersQuery,
    pendingOrdersQuery,
    registeredUsersQuery,
    lowStockCountQuery,
    recentOrdersQuery,
    lowStockProductsQuery,
    latestPrescriptionsQuery,
  ])
    .then(
      ([
        totalOrdersResult,
        pendingOrdersResult,
        registeredUsersResult,
        lowStockCountResult,
        recentOrdersResult,
        lowStockProductsResult,
        latestPrescriptionsResult,
      ]) => {
        const totalOrders =
          totalOrdersResult[0][0] && totalOrdersResult[0][0].totalOrders
            ? totalOrdersResult[0][0].totalOrders
            : 0;

        const pendingOrders =
          pendingOrdersResult[0][0] && pendingOrdersResult[0][0].pendingOrders
            ? pendingOrdersResult[0][0].pendingOrders
            : 0;

        const registeredUsers =
          registeredUsersResult[0][0] &&
          registeredUsersResult[0][0].registeredUsers
            ? registeredUsersResult[0][0].registeredUsers
            : 0;

        const lowStockCount =
          lowStockCountResult[0][0] &&
          lowStockCountResult[0][0].lowStockCount
            ? lowStockCountResult[0][0].lowStockCount
            : 0;

        const recentOrders = recentOrdersResult[0];
        const lowStockProducts = lowStockProductsResult[0];
        const latestPrescriptions = latestPrescriptionsResult[0];

        res.render("admin-dashboard", {
          pageTitle: "Dashboard",
          isAuthenticated: req.session.isLoggedIn,
          userRole: req.session.userRole,
          activePage: "dashboard",

          // cards
          totalOrders: totalOrders,
          pendingOrders: pendingOrders,
          registeredUsers: registeredUsers,
          lowStockCount: lowStockCount,

          // tables
          recentOrders: recentOrders,
          lowStockProducts: lowStockProducts,
          latestPrescriptions: latestPrescriptions,

          errorMessage: null,
        });
      }
    )
    .catch((err) => {
      console.error("Error loading admin dashboard:", err);
      res.status(500).render("admin-dashboard", {
        pageTitle: "Dashboard",
        isAuthenticated: req.session.isLoggedIn,
        userRole: req.session.userRole,
        activePage: "dashboard",

        totalOrders: 0,
        pendingOrders: 0,
        registeredUsers: 0,
        lowStockCount: 0,
        recentOrders: [],
        lowStockProducts: [],
        latestPrescriptions: [],

        errorMessage: "Failed to load dashboard data",
      });
    });
});


router.get("/admin-products", isAdminOrPharmacist, (req, res, next) => {
  const searchQuery = (req.query.search || "").trim();   
  const editId = req.query.edit || null;                

  
  let productsSql = `
    SELECT 
      p.product_id,
      p.name,
      c.name AS category_name,
      p.price,
      p.stock,
      p.requires_prescription
    FROM products p
    JOIN categories c ON p.category_id = c.category_id
  `;
  const params = [];

  if (searchQuery !== "") {
    productsSql += " WHERE p.name LIKE ? ";
    params.push("%" + searchQuery + "%");
  }

  productsSql += " ORDER BY p.product_id ASC";

  const productsPromise = db.execute(productsSql, params);

 
  const categoriesPromise = db.execute(`
    SELECT category_id, name
    FROM categories
    ORDER BY name
  `);

 
  let editingProductPromise;
  if (editId) {
    editingProductPromise = db.execute(
      "SELECT * FROM products WHERE product_id = ?",
      [editId]
    );
  } else {
    
    editingProductPromise = Promise.resolve([[]]);
  }

  Promise.all([productsPromise, categoriesPromise, editingProductPromise])
    .then(([productsResult, categoriesResult, editingResult]) => {
      const products = productsResult[0];
      const categories = categoriesResult[0];

      const editingProduct =
        editingResult[0] && editingResult[0].length > 0
          ? editingResult[0][0]
          : null;

      res.render("admin-products", {
        pageTitle: "Manage Products",
        isAuthenticated: req.session.isLoggedIn,
        userRole: req.session.userRole,
        activePage: "products",

        products: products,
        categories: categories,
        searchQuery: searchQuery,

        editingProduct: editingProduct,   
        errorMessage: null,
      });
    })
    .catch((err) => {
      console.error("Error loading admin products:", err);

      res.status(500).render("admin-products", {
        pageTitle: "Manage Products",
        isAuthenticated: req.session.isLoggedIn,
        userRole: req.session.userRole,
        activePage: "products",

        products: [],
        categories: [],
        searchQuery: "",
        editingProduct: null,
        errorMessage: "Failed to load products",
      });
    });
});


router.get("/admin-orders", isAdminOrPharmacist, (req, res, next) => {
  const statusFilter = req.query.status || "All";     
  const customerSearch = (req.query.customer || "").trim();
  const selectedOrderIdFromQuery = req.query.orderId || null;

  let ordersSql = `
    SELECT 
      o.order_id,
      u.name AS customer_name,
      DATE_FORMAT(o.order_date, '%d/%m/%Y') AS order_date,
      o.total_price,
      o.status
    FROM orders o
    JOIN users u ON o.user_id = u.user_id
    WHERE 1 = 1
  `;
  const ordersParams = [];

  if (statusFilter !== "All") {
    ordersSql += " AND o.status = ? ";
    ordersParams.push(statusFilter);
  }

  if (customerSearch !== "") {
    ordersSql += " AND u.name LIKE ? ";
    ordersParams.push("%" + customerSearch + "%");
  }

  ordersSql += " ORDER BY o.order_date DESC";

  db.execute(ordersSql, ordersParams)
    .then((ordersResult) => {
      const orders = ordersResult[0];

      
      let selectedOrderId = selectedOrderIdFromQuery;
      if (!selectedOrderId && orders.length > 0) {
        selectedOrderId = orders[0].order_id; 
      }

     
      if (!selectedOrderId) {
        res.render("admin-orders", {
          pageTitle: "Manage Orders",
          isAuthenticated: req.session.isLoggedIn,
          userRole: req.session.userRole,
          activePage: "orders",

          orders: orders,
          activeStatus: statusFilter,
          customerSearch: customerSearch,

          selectedOrder: null,
          selectedOrderItems: [],
          selectedOrderId: null,

          errorMessage: null,
        });
        return;
      }

      
      const orderDetailsPromise = db.execute(
        `
        SELECT 
          o.order_id,
          DATE_FORMAT(o.order_date, '%d/%m/%Y') AS order_date,
          o.status,
          o.payment_method,
          o.total_price,
          o.full_name,
          o.phone,
          o.city,
          o.area,
          o.address,
          o.notes,
          u.email
        FROM orders o
        JOIN users u ON o.user_id = u.user_id
        WHERE o.order_id = ?
      `,
        [selectedOrderId]
      );

      const orderItemsPromise = db.execute(
        `
        SELECT 
          oi.quantity,
          oi.unit_price,
          oi.subtotal,
          p.name AS product_name
        FROM order_items oi
        JOIN products p ON oi.product_id = p.product_id
        WHERE oi.order_id = ?
      `,
        [selectedOrderId]
      );

      return Promise.all([orderDetailsPromise, orderItemsPromise]).then(
        ([orderDetailsResult, orderItemsResult]) => {
          const selectedOrder =
            orderDetailsResult[0].length > 0
              ? orderDetailsResult[0][0]
              : null;
          const selectedOrderItems = orderItemsResult[0];

          res.render("admin-orders", {
            pageTitle: "Manage Orders",
            isAuthenticated: req.session.isLoggedIn,
            userRole: req.session.userRole,
            activePage: "orders",

            orders: orders,
            activeStatus: statusFilter,
            customerSearch: customerSearch,

            selectedOrder: selectedOrder,
            selectedOrderItems: selectedOrderItems,
            selectedOrderId: selectedOrderId,

            errorMessage: null,
          });
        }
      );
    })
    .catch((err) => {
      console.error("Error loading admin orders:", err);
      res.status(500).render("admin-orders", {
        pageTitle: "Manage Orders",
        isAuthenticated: req.session.isLoggedIn,
        userRole: req.session.userRole,
        activePage: "orders",

        orders: [],
        activeStatus: "All",
        customerSearch: "",
        selectedOrder: null,
        selectedOrderItems: [],
        selectedOrderId: null,

        errorMessage: "Failed to load orders",
      });
    });
});

router.get("/admin-prescriptions", isPharmacist, (req, res, next) => {
  const statusFilter = req.query.status || "All";     
  const userSearch   = (req.query.user || "").trim(); 
  const selectedIdFromQuery = req.query.prescriptionId || null;

  
  let listSql = `
    SELECT
      pr.id,
      u.name AS user_name,
      DATE_FORMAT(pr.created_at, '%d/%m/%Y') AS uploaded_at,
      pr.status,
      pr.pharmacist_comment AS related_medicine
    FROM prescriptions pr
    JOIN users u ON pr.user_id = u.user_id
    WHERE 1 = 1
  `;
  const listParams = [];

  if (statusFilter !== "All") {
    listSql += " AND pr.status = ? ";
    listParams.push(statusFilter);
  }

  if (userSearch !== "") {
    listSql += " AND u.name LIKE ? ";
    listParams.push("%" + userSearch + "%");
  }

  listSql += " ORDER BY pr.created_at DESC";

  db.execute(listSql, listParams)
    .then((listResult) => {
      const prescriptions = listResult[0];

      // Decide which prescription to show on the right
      let selectedId = selectedIdFromQuery;
      if (!selectedId && prescriptions.length > 0) {
        selectedId = prescriptions[0].id; // default: first row
      }

      // If no prescriptions at all → render without details
      if (!selectedId) {
        res.render("admin-prescriptions", {
          pageTitle: "Manage Prescriptions",
          isAuthenticated: req.session.isLoggedIn,
          userRole: req.session.userRole,
          activePage: "prescriptions",

          prescriptions: prescriptions,
          activeStatus: statusFilter,
          userSearch: userSearch,

          selectedPrescription: null,
          selectedPrescriptionId: null,

          errorMessage: null,
        });
        return;
      }

      // 2) Load selected prescription details (right panel)
      const detailsSql = `
        SELECT
          pr.id,
          DATE_FORMAT(pr.created_at, '%d/%m/%Y') AS uploaded_at,
          pr.status,
          pr.file_path,
          pr.pharmacist_comment AS pharmacist_comment,
          pr.pharmacist_comment AS related_medicine,
          u.name  AS user_name,
          u.email AS user_email,
          u.phone AS user_phone
        FROM prescriptions pr
        JOIN users u ON pr.user_id = u.user_id
        WHERE pr.id = ?
      `;

      return db.execute(detailsSql, [selectedId]).then((detailsResult) => {
        const selectedPrescription =
          detailsResult[0].length > 0 ? detailsResult[0][0] : null;

        res.render("admin-prescriptions", {
          pageTitle: "Manage Prescriptions",
          isAuthenticated: req.session.isLoggedIn,
          userRole: req.session.userRole,
          activePage: "prescriptions",

          prescriptions: prescriptions,      
          activeStatus: statusFilter,        
          userSearch: userSearch,            

          selectedPrescription: selectedPrescription, 
          selectedPrescriptionId: selectedId,

          errorMessage: null,
        });
      });
    })
    .catch((err) => {
      console.error("Error loading admin prescriptions:", err);
      res.status(500).render("admin-prescriptions", {
        pageTitle: "Manage Prescriptions",
        isAuthenticated: req.session.isLoggedIn,
        userRole: req.session.userRole,
        activePage: "prescriptions",

        prescriptions: [],
        activeStatus: "All",
        userSearch: "",
        selectedPrescription: null,
        selectedPrescriptionId: null,

        errorMessage: "Failed to load prescriptions",
      });
    });
});


router.get("/admin-reports", isAdminOrPharmacist, (req, res, next) => {
  
  
  const salesStatuses = ["Approved", "Preparing", "OutForDelivery", "Completed"];

 
const totalSalesPromise = db.execute(
  `
    SELECT IFNULL(SUM(total_price), 0) AS totalSales
    FROM orders
    WHERE status IN (?, ?, ?, ?)
  `,
  salesStatuses
);

const totalOrdersPromise = db.execute(
  `
    SELECT COUNT(*) AS totalOrders
    FROM orders
    WHERE status IN (?, ?, ?, ?)
  `,
  salesStatuses
);

  
  const returningCustomersPromise = db.execute(
    `
      SELECT COUNT(*) AS returningCustomers
      FROM (
        SELECT user_id, COUNT(*) AS cnt
        FROM orders
        WHERE status IN (?, ?, ?, ?)
        GROUP BY user_id
        HAVING cnt >= 2
      ) AS t
    `,
    salesStatuses
  );

  
  const monthlySalesPromise = db.execute(
    `
      SELECT 
        DATE_FORMAT(order_date, '%b') AS month_label,
        MONTH(order_date) AS month_number,
        IFNULL(SUM(total_price), 0) AS totalSales
      FROM orders
      WHERE status IN (?, ?, ?, ?)
        AND YEAR(order_date) = YEAR(CURDATE())
      GROUP BY MONTH(order_date), DATE_FORMAT(order_date, '%b')
      ORDER BY month_number
    `,
    salesStatuses
  );

  
  const topProductsPromise = db.execute(
    `
      SELECT
        p.product_id,
        p.name AS product_name,
        c.name AS category_name,
        SUM(oi.quantity) AS units_sold,
        SUM(oi.subtotal) AS total_revenue
      FROM order_items oi
      JOIN orders o ON oi.order_id = o.order_id
      JOIN products p ON oi.product_id = p.product_id
      JOIN categories c ON p.category_id = c.category_id
      WHERE o.status IN (?, ?, ?, ?)
      GROUP BY p.product_id, p.name, c.name
      ORDER BY units_sold DESC
      LIMIT 4
    `,
    salesStatuses
  );

  
  const ordersByStatusPromise = db.execute(
    `
      SELECT status, COUNT(*) AS num_orders
      FROM orders
      GROUP BY status
    `
  );

  
  const salesByCategoryPromise = db.execute(
    `
      SELECT
        c.name AS category_name,
        SUM(oi.subtotal) AS revenue
      FROM order_items oi
      JOIN orders o     ON oi.order_id = o.order_id
      JOIN products p   ON oi.product_id = p.product_id
      JOIN categories c ON p.category_id = c.category_id
      WHERE o.status IN (?, ?, ?, ?)
      GROUP BY c.category_id, c.name
      ORDER BY revenue DESC
    `,
    salesStatuses
  );

  Promise.all([
    totalSalesPromise,
    totalOrdersPromise,
    returningCustomersPromise,
    monthlySalesPromise,
    topProductsPromise,
    ordersByStatusPromise,
    salesByCategoryPromise,
  ])
    .then(
      ([
        totalSalesResult,
        totalOrdersResult,
        returningCustomersResult,
        monthlySalesResult,
        topProductsResult,
        ordersByStatusResult,
        salesByCategoryResult,
      ]) => {
        const totalSales =
          totalSalesResult[0][0] && totalSalesResult[0][0].totalSales
            ? totalSalesResult[0][0].totalSales
            : 0;

        const totalOrders =
          totalOrdersResult[0][0] && totalOrdersResult[0][0].totalOrders
            ? totalOrdersResult[0][0].totalOrders
            : 0;

        const returningCustomers =
          returningCustomersResult[0][0] &&
          returningCustomersResult[0][0].returningCustomers
            ? returningCustomersResult[0][0].returningCustomers
            : 0;

        const avgOrderValue =
          totalOrders > 0 ? (totalSales / totalOrders): 0;

        const monthlySales = monthlySalesResult[0];       
        const topProducts = topProductsResult[0];         
        const ordersByStatus = ordersByStatusResult[0];   
        const salesByCategory = salesByCategoryResult[0]; 

        res.render("admin-reports", {
          pageTitle: "Reports & Statistics",
          isAuthenticated: req.session.isLoggedIn,
          userRole: req.session.userRole,
          activePage: "reports",

          totalSales: totalSales,
          totalOrders: totalOrders,
          avgOrderValue: avgOrderValue,
          returningCustomers: returningCustomers,

          monthlySales: monthlySales,
          topProducts: topProducts,
          ordersByStatus: ordersByStatus,
          salesByCategory: salesByCategory,

          errorMessage: null,
        });
      }
    )
    .catch((err) => {
      console.error("Error loading admin reports:", err);
      res.status(500).render("admin-reports", {
        pageTitle: "Reports & Statistics",
        isAuthenticated: req.session.isLoggedIn,
        userRole: req.session.userRole,
        activePage: "reports",

        totalSales: 0,
        totalOrders: 0,
        avgOrderValue: 0,
        returningCustomers: 0,

        monthlySales: [],
        topProducts: [],
        ordersByStatus: [],
        salesByCategory: [],

        errorMessage: "Failed to load reports",
      });
    });
});

router.post("/add-product", isAdminOrPharmacist, (req, res, next) => {
  const { name, category_id, price, stock, description } = req.body;
  const requiresPrescription = req.body.requires_prescription ? 1 : 0;

  const imagePath = req.file ? req.file.path : null;
  const normalizedImagePath = imagePath ? imagePath.replace(/\\/g, "/") : null;
console.log("req.file = ", req.file);
  if (!name || !category_id || !price || !stock) {
    return res.status(400).redirect("/admins/admin-products?error=missing_fields");
  }
  db.execute(
    `
      INSERT INTO products
        (name, category_id, description, price, stock, image_url, requires_prescription)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
    [
      name,
      category_id,
      description || null,
      price,
      stock,
      normalizedImagePath,
      requiresPrescription,
    ]
  )
    .then(() => res.redirect("/admins/admin-products"))
    .catch((err) => {
      console.error("Error adding product:", err);
      res.redirect("/admins/admin-products?error=add_failed");
    });
});



router.post("/edit-product/:productId", isAdminOrPharmacist, (req, res, next) => {
  const productId   = req.params.productId;
  const name        = req.body.name;
  const categoryId  = req.body.category_id;
  const description = req.body.description;
  const price       = req.body.price;
  const stock       = req.body.stock;
  const requiresPrescription = req.body.requires_prescription ? 1 : 0;

  
  const newImagePath = req.file ? req.file.path.replace(/\\/g, "/") : null;

  if (!name || !categoryId || !price || !stock) {
    
    return res.redirect("/admins/admin-products?error=missing_fields");
  }

  
  db.execute("SELECT image_url FROM products WHERE product_id = ?", [productId])
    .then(([rows]) => {
      const oldImageUrl = rows.length ? rows[0].image_url : null;

     
      const finalImageUrl = newImagePath || oldImageUrl;

      
      return db.execute(
        `UPDATE products
         SET name = ?, category_id = ?, description = ?, 
             price = ?, stock = ?, image_url = ?, requires_prescription = ?
         WHERE product_id = ?`,
        [
          name,
          categoryId,
          description || null,
          price,
          stock,
          finalImageUrl,
          requiresPrescription,
          productId,
        ]
      ).then(() => {
        
        if (newImagePath && oldImageUrl) {
          deleteFile(oldImageUrl);
        }

        res.redirect("/admins/admin-products?success=updated");
      });
    })
    .catch((error) => {
      console.log(error);
      res.redirect("/admins/admin-products?error=edit_failed");
    });
});


router.post("/delete/:productId", isAdminOrPharmacist, (req, res, next) => {
  const productId = req.params.productId;

  db.execute("DELETE FROM products WHERE product_id = ?", [productId])
    .then((result) => {
      res.redirect("/admins/admin-products");
    })
    .catch((error) => {
      console.log(error);
      res.status(500).render("admin-products", {
          pageTitle: "Manage Products",
        isAuthenticated: req.session.isLoggedIn,
        userRole: req.session.userRole,
        activePage: "products",
        products: [],
        categories: [],
        searchQuery: "",
        editingProduct: null,
        errorMessage: "Failed to load products",
      });
    });
});

router.post(
  "/admin-prescriptions/review",
  isAdminOrPharmacist,
  (req, res, next) => {
    const prescId = req.body.id;             
    const status  = req.body.status;        
    const comment = req.body.comment || null; 

    
    const allowedStatuses = ["Pending", "Approved", "Rejected"];
    if (!allowedStatuses.includes(status)) {
      return res.redirect("/admins/admin-prescriptions?error=invalid_status");
    }

    db.execute(
      "UPDATE prescriptions SET status = ?, pharmacist_comment = ? WHERE id = ?",
      [status, comment, prescId]
    )
      .then(() => {
        res.redirect("/admins/admin-prescriptions?success=updated");
      })
      .catch((err) => {
        console.error("Error updating prescription:", err);
        res.redirect("/admins/admin-prescriptions?error=update_failed");
      });
  }
);
router.post(
  "/admin-prescriptions/:prescriptionId/review",
  isAdminOrPharmacist,
  (req, res, next) => {
    const prescriptionId     = req.params.prescriptionId;
    const status             = req.body.status;
    const pharmacistComment  = req.body.pharmacist_comment || null;

    const allowedStatuses = ["Pending", "Approved", "Rejected"];
    if (!allowedStatuses.includes(status)) {
      return res.redirect("/admins/admin-prescriptions?error=invalid_status");
    }

    db.execute(
      `
      UPDATE prescriptions
      SET status = ?, pharmacist_comment = ?
      WHERE id = ?
      `,
      [status, pharmacistComment, prescriptionId]
    )
      .then(() => {
       
        res.redirect(`/admins/admin-prescriptions?selected=${prescriptionId}&success=updated`);
      })
      .catch((err) => {
        console.error("Error updating prescription:", err);
        res.redirect("/admins/admin-prescriptions?error=update_failed");
      });
  }
);
router.post(
  "/admin-orders/:orderId/update-status",
  isAdminOrPharmacist,
  (req, res, next) => {
    const orderId = req.params.orderId;
    const newStatus = req.body.status;

    if (!newStatus) {
      return res.redirect("/admins/admin-orders");
    }

    db.execute(
      "UPDATE orders SET status = ? WHERE order_id = ?",
      [newStatus, orderId]
    )
      .then(() => {
        res.redirect("/admins/admin-orders?orderId=" + orderId);
      })
      .catch((err) => {
        console.log(err);
        res.redirect("/admins/admin-orders");
      });
  }
);

export default router;
