import express from "express";
import db from "../utils/database.js";

const router = express.Router();
router.get("/register", (req, res, next) => {
    res.render("register", {
    pageTitle: "Register Page",
    errorMessage: null,
    isAuthenticated: req.session.isLoggedIn,
    userRole: req.session.userRole || null,
  });
});

router.post("/register", (req, res, next) => {
    const name = req.body.name;
  const email = req.body.email;
  const password = req.body.password;
  const confirmPassword = req.body.confirmPassword; 
const phone = req.body.phone;
const address = req.body.address;
const city = req.body.city;
  const role = "customer";
    if (!email || !password|| !name || !phone || !address || !city || !confirmPassword) {
    return  res.status(400).render("register", {
      pageTitle: "Register Page",
      errorMessage: "All fields are required.",
      isAuthenticated: req.session.isLoggedIn,
      userRole: req.session.userRole || null,
    });
  }
  if (password !== confirmPassword) {
    return res.status(400).render("register", {
      pageTitle: "Register Page",
        errorMessage: "Passwords do not match.",
        isAuthenticated: req.session.isLoggedIn,
        userRole: req.session.userRole || null,
    });
  }

  // Insert the new user into the database
  db.execute(
    "INSERT INTO users (name, email, password, phone, address, city, role) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [name, email, password, phone, address, city, role]
  )
    .then(() => {
      res.redirect("/auth/login");
    })
    .catch((err) => {
      console.error(err);
      res.status(500).render("register", {
        pageTitle: "Register Page",
        errorMessage: "Something went wrong.",
        isAuthenticated: req.session.isLoggedIn,
        userRole: req.session.userRole || null,
      });
    });
});

router.get("/login", (req, res, next) => {
  res.render("login", {
    pageTitle: "Login Page",
    errorMessage: null,
    isAuthenticated: req.session.isLoggedIn,
    userRole: req.session.userRole || null,
  });
});


router.post("/login", (req, res, next) => {
  console.log("Login attempt");
  const email = req.body.email;
  const password = req.body.password;

  if (!email || !password) {
    return res.status(400).render("login", {
      pageTitle: "Login Page",
      errorMessage: "Please provide both email and password.",
      isAuthenticated: req.session.isLoggedIn,
      userRole: req.session.userRole || null,
    });
  }

  
  db.execute(
    "SELECT user_id, email, password, role FROM users WHERE email = ? AND password = ?",
    [email, password]
  )
    .then((results) => {
      const user = results[0][0];

      if (user) {
        
        req.session.isLoggedIn = true;
        req.session.currentUserEmail = user.email;
        req.session.currentUserId = user.user_id;
        req.session.userRole = user.role; // 'admin' | 'pharmacist' | 'customer'

        req.session.save((err) => {
          if (err) console.error("Session save error:", err);

          if (user.role === "admin") {
            return res.redirect("/admins/admin-dashboard");
          }

          if (user.role === "pharmacist") {
            
            return res.redirect("/admins/admin-dashboard");
          }

         
          return res.redirect("/shops/index"); 
        });
      } else {
        
        res.status(401).render("login", {
          pageTitle: "Login Page",
          errorMessage: "Invalid email or password.",
          isAuthenticated: req.session.isLoggedIn,
          userRole: req.session.userRole || null,
        });
      }
    })
    .catch((err) => {
      console.error(err);
      res.status(500).render("login", {
        pageTitle: "Login Page",
        errorMessage: "Something went wrong.",
        isAuthenticated: req.session.isLoggedIn,
        userRole: req.session.userRole || null,
      });
    });
});


router.post("/logout", (req, res, next) => {
  req.session.destroy((err) => {
    if (err) {
      console.error("Error destroying session:", err);
    }
    res.redirect("/auth/login");
  });
});

export default router;

