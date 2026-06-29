import Razorpay from "razorpay";
import crypto from "crypto";

export const getMerchantUpi = () => (process.env.MERCHANT_UPI || "").trim();

let razorpay = null;

if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    razorpay = new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
    console.log("Razorpay client initialized successfully.");
} else {
    console.warn("Razorpay API keys missing. Payment order creation will be unavailable until configured.");
}

export const createRazorpayOrder = async (amount, receiptId) => {
    if (!razorpay) {
        throw new Error("Razorpay credentials are not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.");
    }

    const amountInPaise = Math.round(amount * 100);

    try {
        const order = await razorpay.orders.create({
            amount: amountInPaise,
            currency: "INR",
            receipt: receiptId,
            notes: {
                merchantUpi: getMerchantUpi() || "not-configured",
            },
        });

        return {
            mode: "razorpay",
            id: order.id,
            amount: order.amount,
            currency: order.currency,
        };
    } catch (error) {
        console.error("Razorpay order creation error:", error);
        throw new Error(`Razorpay order creation failed: ${error.message}`);
    }
};

export const verifyRazorpaySignature = (orderId, paymentId, signature) => {
    if (!process.env.RAZORPAY_KEY_SECRET) {
        throw new Error("Razorpay credentials are not configured. Cannot verify payments.");
    }

    const body = `${orderId}|${paymentId}`;
    const expectedSignature = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(body)
        .digest("hex");

    const expected = Buffer.from(expectedSignature);
    const received = Buffer.from(signature);

    return expected.length === received.length && crypto.timingSafeEqual(expected, received);
};
