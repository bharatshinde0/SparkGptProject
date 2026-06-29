import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import connectDB from "./config/db.js";
import { sanitizeRequest } from "./middleware/sanitize.js";

// Routes imports
import authRoutes from "./routes/auth.js";
import chatRoutes from "./routes/chat.js";
import paymentRoutes from "./routes/payment.js";
import libraryRoutes from "./routes/library.js";
import searchRoutes from "./routes/search.js";

const app = express();
const PORT = process.env.PORT || 8080;
const allowedOrigins = (process.env.CORS_ORIGINS || "http://localhost:5173,http://localhost:5174")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

// Connect to Database
connectDB();

// Security and Parsers Middleware
app.use(helmet());
app.use(cookieParser());
app.use(
    cors({
        origin: allowedOrigins,
        credentials: true,
        methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
    })
);
app.use(express.json({
    verify: (req, res, buf) => {
        if (req.originalUrl === "/api/payment/webhook") {
            req.rawBody = buf.toString();
        }
    },
}));
app.use(sanitizeRequest);

// Rate Limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 200, // Limit each IP to 200 requests per window
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: "Too many requests. Please try again later." },
});
app.use("/api", limiter);

// Route mountings
app.use("/api/auth", authRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/library", libraryRoutes);
app.use("/api/search", searchRoutes);

app.get("/", (req, res) => {
    res.send("SparkGPT Premium Enterprise API is operational.");
});

// Start Server
app.listen(PORT, () => {
    console.log(`[SparkGPT Backend] Server running on http://localhost:${PORT}`);
});
