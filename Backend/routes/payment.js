import express from "express";
import {
    createOrder,
    getPaymentConfig,
    verifyPayment,
    handleRazorpayWebhook,
    listPayments,
} from "../controllers/paymentController.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();

router.get("/config", protect, getPaymentConfig);
router.post("/order", protect, createOrder);
router.post("/verify", protect, verifyPayment);
router.get("/history", protect, listPayments);
router.post("/webhook", handleRazorpayWebhook);

export default router;
