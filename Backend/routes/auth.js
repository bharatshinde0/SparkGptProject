import express from "express";
import {
    register,
    login,
    logout,
    forgotPassword,
    resetPassword,
    googleSSO,
    getMe,
    getAuthCapabilities,
    updateProfile,
    changePassword,
} from "../controllers/authController.js";
import { optionalProtect, protect } from "../middleware/auth.js";
import rateLimit from "express-rate-limit";

const router = express.Router();
const authLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: "Too many authentication attempts. Please try again shortly." },
});

router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);
router.post("/logout", logout);
router.post("/forgot-password", authLimiter, forgotPassword);
router.post("/reset-password", authLimiter, resetPassword);
router.post("/google", authLimiter, googleSSO);
router.get("/capabilities", getAuthCapabilities);
router.get("/me", optionalProtect, getMe);
router.put("/profile", protect, updateProfile);
router.put("/password", protect, changePassword);

export default router;
