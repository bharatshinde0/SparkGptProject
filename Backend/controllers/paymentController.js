import Payment from "../models/Payment.js";
import User from "../models/User.js";
import crypto from "crypto";
import { createRazorpayOrder, getMerchantUpi, verifyRazorpaySignature } from "../services/razorpayService.js";

const PLAN_PRICES = {
    "Medium": 299, // ₹299 INR
    "Pro": 999,    // ₹999 INR
};

/* =========================================================
   PAYMENT CONFIGURATION
   ========================================================= */
export const getPaymentConfig = async (req, res) => {
    const merchantUpi = getMerchantUpi();

    return res.status(200).json({
        success: true,
        currency: "INR",
        merchantUpi: merchantUpi || null,
        razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
        methods: ["upi", "card", "netbanking", "wallet"],
    });
};

/* =========================================================
   CREATE RAZORPAY ORDER
   ========================================================= */
export const createOrder = async (req, res) => {
    const { plan } = req.body;

    if (!plan || !PLAN_PRICES[plan]) {
        return res.status(400).json({ success: false, message: "Invalid plan type specified" });
    }

    const price = PLAN_PRICES[plan];
    const receiptId = `receipt_${req.user._id.toString().slice(-4)}_${Date.now()}`;

    try {
        const orderData = await createRazorpayOrder(price, receiptId);

        // Save pending payment record
        await Payment.create({
            userId: req.user._id,
            amount: price,
            currency: "INR",
            razorpayOrderId: orderData.id,
            status: "pending",
            planType: plan,
        });

        return res.status(201).json({
            success: true,
            orderId: orderData.id,
            amount: orderData.amount,
            currency: orderData.currency,
            mode: orderData.mode,
            key: process.env.RAZORPAY_KEY_ID,
            notes: {
                merchantUpi: getMerchantUpi() || "not-configured",
                plan: plan,
            }
        });
    } catch (error) {
        console.error("Payment Order Controller error:", error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   VERIFY RAZORPAY PAYMENT & ACTIVATE ACCOUNT
   ========================================================= */
export const verifyPayment = async (req, res) => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, plan } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !plan) {
        return res.status(400).json({ success: false, message: "Payment parameters are incomplete" });
    }

    try {
        const isVerified = verifyRazorpaySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature);
        if (!isVerified) {
            return res.status(400).json({ success: false, message: "Transaction verification signature invalid" });
        }

        // Find associated payment
        const payment = await Payment.findOne({ razorpayOrderId: razorpay_order_id, userId: req.user._id });
        if (!payment) {
            return res.status(404).json({ success: false, message: "Order record not found" });
        }

        if (payment.planType !== plan || !PLAN_PRICES[plan] || payment.amount !== PLAN_PRICES[plan]) {
            return res.status(400).json({ success: false, message: "Payment plan does not match the original order" });
        }

        payment.paymentId = razorpay_payment_id;
        payment.razorpaySignature = razorpay_signature;
        payment.status = "captured";
        await payment.save();

        // Update User subscription
        const user = await User.findById(req.user._id);
        user.plan = payment.planType;
        
        // Reset query counter and extend expiry by 30 days
        user.chatsUsed = 0;
        user.planExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
        await user.save();

        console.log(`Plan upgraded for user ${user.email} -> ${plan} (Expiry: ${user.planExpiry})`);

        return res.status(200).json({
            success: true,
            message: `Account upgraded to ${plan} successfully. Expiry set to ${user.planExpiry.toLocaleDateString()}`,
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                mobile: user.mobile,
                plan: user.plan,
                role: user.role,
                chatsUsed: user.chatsUsed,
                planExpiry: user.planExpiry,
            }
        });

    } catch (error) {
        console.error("Verify Payment Controller error:", error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   LIST AUTHENTICATED USER PAYMENT HISTORY
   ========================================================= */
export const listPayments = async (req, res) => {
    try {
        const payments = await Payment.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(25);
        return res.status(200).json({ success: true, data: payments });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   RAZORPAY WEBHOOKS LISTENER (REAL PROD VERIFICATION)
   ========================================================= */
export const handleRazorpayWebhook = async (req, res) => {
    // Verifies Webhook secret signature to update status asynchronously
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = req.headers["x-razorpay-signature"];

    if (!webhookSecret) {
        return res.status(500).json({ success: false, message: "Razorpay webhook secret is not configured" });
    }

    if (!signature) {
        return res.status(400).json({ success: false, message: "Signature missing" });
    }

    const bodyStr = req.rawBody || JSON.stringify(req.body);
    const expectedSig = crypto
        .createHmac("sha256", webhookSecret)
        .update(bodyStr)
        .digest("hex");

    if (expectedSig !== signature) {
        return res.status(400).json({ success: false, message: "Invalid webhook signature" });
    }

    // Process event
    const event = req.body.event;
    console.log(`[RAZORPAY WEBHOOK] Received event: ${event}`);

    try {
        if (event === "payment.captured") {
            const payload = req.body.payload.payment.entity;
            const orderId = payload.order_id;
            const paymentId = payload.id;

            const payment = await Payment.findOne({ razorpayOrderId: orderId });
            if (payment && payment.status !== "captured") {
                payment.status = "captured";
                payment.paymentId = paymentId;
                await payment.save();

                const user = await User.findById(payment.userId);
                if (user) {
                    user.plan = payment.planType;
                    user.chatsUsed = 0;
                    user.planExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
                    await user.save();
                    console.log(`[RAZORPAY WEBHOOK] Upgraded user ${user.email} plan via webhook.`);
                }
            }
        }

        if (event === "payment.failed") {
            const payload = req.body.payload.payment.entity;
            const payment = await Payment.findOne({ razorpayOrderId: payload.order_id });
            if (payment && payment.status === "pending") {
                payment.status = "failed";
                payment.paymentId = payload.id;
                await payment.save();
            }
        }
        return res.status(200).json({ status: "ok" });
    } catch (err) {
        console.error("Webhook processing failed:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
};
