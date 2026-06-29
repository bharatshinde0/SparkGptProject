import mongoose from "mongoose";

const passwordResetTokenSchema = new mongoose.Schema(
    {
        email: {
            type: String,
            required: true,
            lowercase: true,
            trim: true,
            index: true,
        },
        tokenHash: {
            type: String,
            required: true,
        },
        expiry: {
            type: Date,
            required: true,
            index: { expires: 0 },
        },
    },
    {
        timestamps: true,
    }
);

export default mongoose.model("PasswordResetToken", passwordResetTokenSchema);
