import express from "express";
import db from "../utils/database.js";

const router = express.Router();

router.get("/index", (req, res, next) => {

  
  db.execute("SELECT * FROM categories ORDER BY name")
    .then((catResult) => {
      const categories = catResult[0];

      
      return db.execute(
        `SELECT p.*, c.name AS category_name
         FROM products p
         JOIN categories c ON p.category_id = c.category_id
         ORDER BY p.created_at DESC
         LIMIT 4`
      ).then((prodResult) => {
        const featuredProducts = prodResult[0];

        res.render("index", {
          pageTitle: "GreenLife Pharmacy",
          categories: categories,
          featuredProducts: featuredProducts,
          isAuthenticated: req.session.isLoggedIn,
          userRole: req.session.userRole,
          errorMessage: null,
        });
      });
    })
    .catch((error) => {
      console.log(error);
      res.status(500).render("index", {
        pageTitle: "GreenLife Pharmacy",
        categories: [],
        featuredProducts: [],
        isAuthenticated: req.session.isLoggedIn,
        userRole: req.session.userRole,
        errorMessage: "Failed to load home page",
      });
    });
});


router.get("/shop", (req, res, next) => {
  const selectedCategory = req.query.category || "";  
  const search = req.query.search || "";

  
  const categoriesQuery = `
    SELECT category_id, name
    FROM categories
    ORDER BY name
  `;

 
  let productsQuery = `
    SELECT 
      p.product_id,
      p.name,
      p.description,
      p.price,
      p.image_url,
      p.requires_prescription,
      c.name AS category_name,
      c.category_id
    FROM products p
    JOIN categories c ON p.category_id = c.category_id
    WHERE 1 = 1
  `;

  const params = [];

  
  if (selectedCategory) {
    productsQuery += " AND c.category_id = ?";
    params.push(selectedCategory);
  }

  
  if (search) {
    productsQuery += " AND p.name LIKE ?";
    params.push("%" + search + "%");
  }

  productsQuery += " ORDER BY p.name";

  Promise.all([
    db.execute(categoriesQuery),
    db.execute(productsQuery, params),
  ])
    .then(([categoriesResult, productsResult]) => {
      res.render("shop", {
        pageTitle: "Shop",
        categories: categoriesResult[0],
        products: productsResult[0],

        selectedCategory,
        search,

        isAuthenticated: req.session.isLoggedIn,
      });
    })
    .catch(err => {
      console.log(err);
      res.status(500).render("shop", {
        pageTitle: "Shop",
        categories: [],
        products: [],
        errorMessage: "Failed to load products",
        selectedCategory: "",
        search: "",
        isAuthenticated: req.session.isLoggedIn,
      });
    });
});
router.get("/product/:productId", (req, res, next) => {
  const productId = req.params.productId;

  db.execute(
    "SELECT p.*, c.name AS category_name FROM products p LEFT JOIN categories c ON p.category_id = c.category_id WHERE p.product_id = ?",
    [productId]
  )
    .then((results) => {
      const product = results[0][0];

      if (!product) {
        return res.redirect("/shops/shop");
      }

      res.render("product-details", {
        pageTitle: product.name,
        product: product,
        isAuthenticated: req.session.isLoggedIn,
        userRole: req.session.userRole,
      });
    })
    .catch((err) => {
      console.log(err);
      res.redirect("/shops/shop");
    });
});



router.get("/aboutus", (req, res) => {
  res.render("aboutus", {
    pageTitle: "About Us",
    isAuthenticated: req.session.isLoggedIn,
    userRole: req.session.userRole,
  });
});

router.get("/contact", (req, res) => {
  res.render("contact", {
    pageTitle: "Contact Us",
    isAuthenticated: req.session.isLoggedIn,
    userRole: req.session.userRole,
  });
});
export default router;

