import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import db from "../utils/database.js";
import { isAuth, isPharmacist } from "../utils/auth-middleware.js";
import { deleteFile } from "../utils/file.js";
const router = express.Router();

router.get("/upload", isAuth, (req, res, next) => {

  res.render("upload-prescription", {
    pageTitle: "Upload Prescription",
    isAuthenticated: req.session.isLoggedIn,
    userRole: req.session.userRole,
    errorMessage: null
  });

});

router.post("/upload", isAuth, (req, res, next) => {
  const userId = req.session.currentUserId;
  const relatedMedicine = req.body.relatedMedicine || null;
  const notes = req.body.notes || null;

  if (!req.file) {
    return res.render("upload-prescription", {
      pageTitle: "Upload Prescription",
      isAuthenticated: req.session.isLoggedIn,
      userRole: req.session.userRole,
      errorMessage: "Please upload a prescription image.",
    });
  }

  const filePath = req.file.path;  

  db.execute(
    `INSERT INTO prescriptions
     (user_id, file_path, related_medicine, pharmacist_comment, status)
     VALUES (?, ?, ?, ?, 'Pending')`,
    [userId, filePath, relatedMedicine, notes]
  )
    .then(() => {
      res.redirect("/orders/checkout");
    })
    .catch((err) => {
      console.log(err);
      res.status(500).render("upload-prescription", {
        pageTitle: "Upload Prescription",
        isAuthenticated: req.session.isLoggedIn,
        userRole: req.session.userRole,
        errorMessage: "Failed to upload prescription.",
      });
    });
});
router.get("/my-prescriptions", isAuth, (req, res) => {
  const userId = req.session.currentUserId;

  db.execute(
    "SELECT id, file_path, related_medicine, pharmacist_comment, status, created_at \
     FROM prescriptions \
     WHERE user_id = ? \
     ORDER BY created_at DESC",
    [userId]
  )
  .then((results) => {
    const prescriptions = results[0];

    res.render("myprescriptions", {
      pageTitle: "My Prescriptions",
      prescriptions: prescriptions,
      isAuthenticated: req.session.isLoggedIn,
      userRole: req.session.userRole,
    });
  })
  .catch((err) => {
    console.log(err);
    res.render("myprescriptions", {
      pageTitle: "My Prescriptions",
      prescriptions: [],
      errorMessage: "Failed to load prescriptions",
      isAuthenticated: req.session.isLoggedIn,
      userRole: req.session.userRole,
    });
  });
});
export default router;

