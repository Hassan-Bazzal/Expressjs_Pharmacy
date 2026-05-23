import express from 'express';
import bodyParser from 'body-parser';
import cors from 'cors';
 import path from 'path';
import { fileURLToPath } from 'url';
import shopRoutes from './routes/shops.js';
import authRoutes from './routes/auth.js';
import adminRoutes from "./routes/admins.js"
import rootDir from './utils/path.js';
import session from 'express-session'; 
import MySQLConnect from 'express-mysql-session';
import cartRoutes from './routes/carts.js';
import ordersRoutes from './routes/orders.js';
import prescriptionRoutes from './routes/prescriptions.js';
import multer from "multer";

 const app = express();

 const options = {
   host: 'localhost',
   port: 3306,
   user: 'root',
   password: '040403h@ss@n',
   database: 'greenlifepharmacy',
 };
 // configure multer for file uploads
const fileStorage = multer.diskStorage({
  // Destination folder for uploaded files
  destination: (req, file, cb) => {
    cb(null, "images");
  },

  // Filename for uploaded files (we prepend a timestamp to avoid name conflicts)
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

// file filter to accept only png and jpeg files
const fileFilter = (req, file, cb) => {
  if (file.mimetype === "image/png" || file.mimetype === "image/jpeg") {
    cb(null, true);
  } else {
    cb(null, false);
  }
};

 const MySQLStore = MySQLConnect(session);
 const sessionStore = new MySQLStore(options);


 app.use(session({
    secret: "keyboard cat",
    resave: false,
    saveUninitialized: false,
    name: "session_id_name",
    store: sessionStore,
  cookie: {
      maxAge: null,      // SESSION COOKIE (dies when browser closes)
    }}));

  sessionStore
  .onReady()
  .then(() => {
    // MySQL session store ready for use.
    console.log("MySQLStore ready");
  })
  .catch((error) => {
    // Something went wrong.
    console.error(error);
  });


app.use(cors());
app.set("view engine","ejs");
app.set("views","views");

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.static(path.join(rootDir, 'public')));
app.use("/images", express.static(path.join(__dirname, "images")));

app.use(bodyParser.urlencoded({ extended: false }));
app.use(
  multer({ storage: fileStorage, fileFilter: fileFilter }).single("image")
);
app.use('/admins',adminRoutes);
app.use('/auth',authRoutes);
app.use('/carts',cartRoutes);
app.use('/orders',ordersRoutes);
app.use('/prescriptions',prescriptionRoutes);
app.use('/shops',shopRoutes);

app.use((req, res, next) => {
  res.status(404).render("404", { pageTitle: "THIS PAGE IS NOT FOUND",
    isAuthenticated: req.session.isLoggedIn });
});
app.listen(8000, "localhost", () =>
  console.log("server listening on port 8000")
);
