

export function isAuth(req, res, next) {
  if (!req.session.isLoggedIn) {
    return res.redirect("/auth/login");
  }
  next();
}

export function isAdmin(req, res, next) {
  if (!req.session.isLoggedIn || req.session.userRole !== "admin") {
    return res.status(403).render("403", {
      pageTitle: "Forbidden",
      isAuthenticated: req.session.isLoggedIn,
      userRole: req.session.userRole || null,
    });
  }
  next();
}

export function isPharmacist(req, res, next) {
  if (!req.session.isLoggedIn || req.session.userRole !== "pharmacist") {
    return res.status(403).render("403", {
      pageTitle: "Forbidden",
      isAuthenticated: req.session.isLoggedIn,
      userRole: req.session.userRole || null,
    });
  }
  next();
}

export function isAdminOrPharmacist(req, res, next) {
  if (
    !req.session.isLoggedIn ||
    !["admin", "pharmacist"].includes(req.session.userRole)
  ) {
    return res.status(403).render("403", {
      pageTitle: "Forbidden",
      isAuthenticated: req.session.isLoggedIn,
      userRole: req.session.userRole || null,
    });
  }
  next();
}
