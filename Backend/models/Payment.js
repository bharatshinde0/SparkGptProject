import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        amount: {
            type: Number,
            required: true,
        },
        currency: {
            type: String,
            default: "INR",
        },
        paymentId: {
            type: String,
        },
        razorpayOrderId: {
            type: String,
            required: true,
            unique: true,
        },
        razorpaySignature: {
            type: String,
        },
        status: {
            type: String,
            enum: ["pending", "captured", "failed"],
            default: "pending",
        },
        planType: {
            type: String,
            enum: ["Medium", "Pro"],
            required: true,
        },
    },
    {
        timestamps: true,
    }
);

export default mongoose.model("Payment", paymentSchema);
