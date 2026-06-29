import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        mobile: {
            type: String,
            trim: true,
        },
        password: {
            type: String,
            required: function () {
                return !this.googleId && this.provider === "local";
            },
        },
        googleId: {
            type: String,
        },
        provider: {
            type: String,
            enum: ["local", "google"],
            default: "local",
        },
        plan: {
            type: String,
            enum: ["Free", "Medium", "Pro"],
            default: "Free",
        },
        role: {
            type: String,
            enum: ["Free user", "Medium user", "Pro user", "Admin"],
            default: "Free user",
        },
        chatsUsed: {
            type: Number,
            default: 0,
        },
        planExpiry: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// Auto-adjust role based on plan before saving
userSchema.pre("save", function () {
    if (this.isModified("plan")) {
        if (this.plan === "Pro") {
            this.role = "Pro user";
        } else if (this.plan === "Medium") {
            this.role = "Medium user";
        } else {
            this.role = "Free user";
        }
    }
});

export default mongoose.model("User", userSchema);
