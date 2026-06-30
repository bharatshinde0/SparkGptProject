import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import connectDB from "./config/db.js";
import { sanitizeRequest } from "./middleware/sanitize.js";

import authRoutes from "./routes/auth.js";
import chatRoutes from "./routes/chat.js";
import paymentRoutes from "./routes/payment.js";
import libraryRoutes from "./routes/library.js";
import searchRoutes from "./routes/search.js";

const app = express();
const PORT = process.env.PORT || 8080;

const allowedOrigins = [
    process.env.CORS_ORIGINS,
    process.env.FRONTEND_URL,
    process.env.CLIENT_URL,
    process.env.CORS_ORIGIN,
    process.env.RENDER_EXTERNAL_URL,
    "https://sparkgptproject-2.onrender.com",
    "https://sparkgptproject11.onrender.com",
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:3000",
]
    .filter(Boolean)
    .flatMap((value) => value.split(","))
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);

const corsOptions = {
    origin(origin, callback) {
        if (!origin) {
            return callback(null, true);
        }

        const cleanOrigin = origin.replace(/\/$/, "");

        if (allowedOrigins.includes(cleanOrigin)) {
            return callback(null, true);
        }

        return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
};

connectDB();

app.use(
    helmet({
        crossOriginResourcePolicy: { policy: "cross-origin" },
    })
);
app.use(cookieParser());
app.use(cors(corsOptions));

app.use(
    express.json({
        verify: (req, res, buf) => {
            if (req.originalUrl === "/api/payment/webhook") {
                req.rawBody = buf.toString();
            }
        },
    })
);

app.use(sanitizeRequest);

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 200,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: "Too many requests. Please try again later." },
});
app.use("/api", limiter);

app.use("/api/auth", authRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/library", libraryRoutes);
app.use("/api/search", searchRoutes);

app.get("/", (req, res) => {
    res.send("SparkGPT Premium Enterprise API is operational.");
});

app.listen(PORT, () => {
    console.log(`[SparkGPT Backend] Server running on http://localhost:${PORT}`);
    console.log(`[CORS] Allowed origins: ${allowedOrigins.join(", ")}`);
});
