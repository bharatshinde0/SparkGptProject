import bcrypt from "bcryptjs";
import fetch from "node-fetch";
import crypto from "crypto";
import User from "../models/User.js";
import PasswordResetToken from "../models/PasswordResetToken.js";
import Session from "../models/Session.js";
import Library from "../models/Library.js";
import { generateAccessToken, generateRefreshToken, cookieOptions } from "../middleware/auth.js";
import { sendEmail, isEmailConfigured } from "../services/emailService.js";

const generateResetCode = () => crypto.randomInt(100000, 999999).toString();

const isConfiguredValue = (value) => {
    if (!value) return false;

    const normalized = value.trim().toLowerCase();
    return ![
        "your_google_oauth_web_client_id.apps.googleusercontent.com",
        "replace_with_google_client_id",
        "google_client_id",
    ].includes(normalized) && !normalized.includes("your_") && !normalized.includes("replace_");
};

const isGoogleOAuthConfigured = () => isConfiguredValue(process.env.GOOGLE_CLIENT_ID);

/* =========================================================
   EMAIL/PASSWORD REGISTRATION
   ========================================================= */
export const register = async (req, res) => {
    const { name, email, password, mobile } = req.body;

    if (!name || !email || !password) {
        return res.status(400).json({ success: false, message: "Name, email and password are required" });
    }

    try {
        const userExists = await User.findOne({ email: email.toLowerCase() });
        if (userExists) {
            return res.status(400).json({ success: false, message: "Email is already registered" });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const user = await User.create({
            name,
            email: email.toLowerCase(),
            password: hashedPassword,
            mobile,
            plan: "Free",
            role: "Free user",
            chatsUsed: 0,
        });

        // Initialize Library space for user
        await Library.create({ userId: user._id, savedPrompts: [], documents: [], notes: [] });

        const accessToken = generateAccessToken(user._id);
        const refreshToken = generateRefreshToken(user._id);

        await Session.create({
            userId: user._id,
            refreshToken,
            ip: req.ip || req.headers["x-forwarded-for"] || "127.0.0.1",
            userAgent: req.headers["user-agent"] || "unknown",
        });

        res.cookie("accessToken", accessToken, { ...cookieOptions, maxAge: 15 * 60 * 1000 });
        res.cookie("refreshToken", refreshToken, { ...cookieOptions, maxAge: 30 * 24 * 60 * 60 * 1000 });

        return res.status(201).json({
            success: true,
            message: "Registration completed successfully.",
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                mobile: user.mobile,
                plan: user.plan,
                role: user.role,
                chatsUsed: user.chatsUsed,
                planExpiry: user.planExpiry,
            },
        });
    } catch (error) {
        console.error("Signup error:", error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   EMAIL/PASSWORD LOGIN
   ========================================================= */
export const login = async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ success: false, message: "Email and password are required" });
    }

    try {
        const user = await User.findOne({ email: email.toLowerCase() });
        if (!user || user.provider !== "local") {
            return res.status(401).json({ success: false, message: "Invalid email credentials or login type" });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: "Invalid email credentials" });
        }

        // Create JWT tokens
        const accessToken = generateAccessToken(user._id);
        const refreshToken = generateRefreshToken(user._id);

        // Record session to DB
        await Session.create({
            userId: user._id,
            refreshToken,
            ip: req.ip || req.headers["x-forwarded-for"] || "127.0.0.1",
            userAgent: req.headers["user-agent"] || "unknown",
        });

        // Set HttpOnly Cookies
        res.cookie("accessToken", accessToken, { ...cookieOptions, maxAge: 15 * 60 * 1000 }); // 15m
        res.cookie("refreshToken", refreshToken, { ...cookieOptions, maxAge: 30 * 24 * 60 * 60 * 1000 }); // 30d

        return res.status(200).json({
            success: true,
            message: "Authentication successful",
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                mobile: user.mobile,
                plan: user.plan,
                role: user.role,
                chatsUsed: user.chatsUsed,
                planExpiry: user.planExpiry,
            },
        });
    } catch (error) {
        console.error("Login error:", error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   LOGOUT SESSION
   ========================================================= */
export const logout = async (req, res) => {
    const refreshToken = req.cookies?.refreshToken;

    try {
        if (refreshToken) {
            await Session.findOneAndDelete({ refreshToken });
        }

        // Clear HTTP cookies
        res.clearCookie("accessToken", cookieOptions);
        res.clearCookie("refreshToken", cookieOptions);

        return res.status(200).json({ success: true, message: "Logged out successfully" });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   FORGOT PASSWORD - REQUEST EMAIL LINK/CODE
   ========================================================= */
export const forgotPassword = async (req, res) => {
    const { email } = req.body;

    if (!email) {
        return res.status(400).json({ success: false, message: "Provide account email address" });
    }

    if (!isEmailConfigured()) {
        return res.status(503).json({
            success: false,
            message: "Password reset email is not configured. Add EMAIL_HOST, EMAIL_USER, and EMAIL_PASS in Backend/.env, then restart the backend.",
        });
    }

    try {
        const user = await User.findOne({ email: email.toLowerCase() });
        if (!user || user.provider !== "local") {
            return res.status(404).json({ success: false, message: "No local credentials account registered under this email" });
        }

        const resetCode = generateResetCode();
        const expiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiry

        const resetHash = await bcrypt.hash(resetCode, 10);

        await PasswordResetToken.findOneAndUpdate(
            { email: email.toLowerCase() },
            { tokenHash: resetHash, expiry },
            { upsert: true }
        );

        const html = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; padding: 24px; border: 1px solid #e2e8f0; border-radius: 8px;">
                <h2 style="color: #4F46E5; margin-bottom: 16px;">SparkGPT Password Reset Request</h2>
                <p>We received a request to change your account password. Enter the code below to reset:</p>
                <div style="font-size: 28px; font-weight: bold; color: #1e1b4b; background: #f1f5f9; padding: 12px 24px; border-radius: 4px; display: inline-block; letter-spacing: 4px; margin: 18px 0;">${resetCode}</div>
                <p>This code is valid for 10 minutes.</p>
            </div>
        `;
        await sendEmail({
            to: email.toLowerCase(),
            subject: "SparkGPT Password Reset Request",
            html,
        });

        return res.status(200).json({
            success: true,
            message: "Password reset verification dispatched.",
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   RESET PASSWORD
   ========================================================= */
export const resetPassword = async (req, res) => {
    const { email, code, newPassword } = req.body;

    if (!email || !code || !newPassword) {
        return res.status(400).json({ success: false, message: "Email, reset code, and new password are required" });
    }

    try {
        const record = await PasswordResetToken.findOne({ email: email.toLowerCase() });
        if (!record) {
            return res.status(400).json({ success: false, message: "Invalid or expired password reset code" });
        }

        if (record.expiry < new Date()) {
            await PasswordResetToken.deleteOne({ _id: record._id });
            return res.status(400).json({ success: false, message: "Password reset code has expired" });
        }

        const resetMatches = await bcrypt.compare(code, record.tokenHash);
        if (!resetMatches) {
            return res.status(400).json({ success: false, message: "Invalid or expired password reset code" });
        }

        const user = await User.findOne({ email: email.toLowerCase() });
        if (!user) {
            return res.status(404).json({ success: false, message: "User account not found" });
        }

        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(newPassword, salt);
        await user.save();

        await PasswordResetToken.deleteOne({ _id: record._id });

        return res.status(200).json({ success: true, message: "Password updated successfully. Login with your new password." });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   GOOGLE SSO EXCHANGE
   ========================================================= */
export const googleSSO = async (req, res) => {
    const { credential } = req.body;

    if (!isGoogleOAuthConfigured()) {
        return res.status(503).json({ success: false, message: "Google OAuth is not configured for this deployment" });
    }

    if (!credential) {
        return res.status(400).json({ success: false, message: "Google OAuth credential is required" });
    }

    try {
        const tokenInfoResponse = await fetch(
            `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
        );
        const profile = await tokenInfoResponse.json();

        if (!tokenInfoResponse.ok || profile.error_description) {
            return res.status(401).json({ success: false, message: "Google credential verification failed" });
        }

        if (profile.aud !== process.env.GOOGLE_CLIENT_ID) {
            return res.status(401).json({ success: false, message: "Google OAuth audience mismatch" });
        }

        if (profile.email_verified !== "true" && profile.email_verified !== true) {
            return res.status(401).json({ success: false, message: "Google email address is not verified" });
        }

        const email = profile.email.toLowerCase();
        const name = profile.name || email.split("@")[0];
        const googleId = profile.sub;
        let user = await User.findOne({ email: email.toLowerCase() });

        if (!user) {
            user = await User.create({
                name,
                email: email.toLowerCase(),
                googleId,
                provider: "google",
                plan: "Free",
                role: "Free user",
                chatsUsed: 0,
            });
            await Library.create({ userId: user._id, savedPrompts: [], documents: [], notes: [] });
        } else if (!user.googleId) {
            // Link google account to existing local account
            user.googleId = googleId;
            user.provider = "google";
            await user.save();
        }

        const accessToken = generateAccessToken(user._id);
        const refreshToken = generateRefreshToken(user._id);

        await Session.create({
            userId: user._id,
            refreshToken,
            ip: req.ip || "127.0.0.1",
            userAgent: req.headers["user-agent"] || "unknown",
        });

        res.cookie("accessToken", accessToken, { ...cookieOptions, maxAge: 15 * 60 * 1000 });
        res.cookie("refreshToken", refreshToken, { ...cookieOptions, maxAge: 30 * 24 * 60 * 60 * 1000 });

        return res.status(200).json({
            success: true,
            message: "Authentication successful via Google",
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                mobile: user.mobile,
                plan: user.plan,
                role: user.role,
                chatsUsed: user.chatsUsed,
                planExpiry: user.planExpiry,
            },
        });
    } catch (error) {
        console.error("Google auth error:", error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   FETCH CURRENT LOGGED IN USER
   ========================================================= */
export const getMe = async (req, res) => {
    try {
        if (!req.user) {
            return res.status(200).json({
                success: true,
                authenticated: false,
                user: null,
            });
        }

        return res.status(200).json({
            success: true,
            authenticated: true,
            user: {
                _id: req.user._id,
                name: req.user.name,
                email: req.user.email,
                mobile: req.user.mobile,
                plan: req.user.plan,
                role: req.user.role,
                chatsUsed: req.user.chatsUsed,
                planExpiry: req.user.planExpiry,
                provider: req.user.provider,
            },
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   PUBLIC AUTH CAPABILITIES
   ========================================================= */
export const getAuthCapabilities = async (req, res) => {
    return res.status(200).json({
        success: true,
        capabilities: {
            googleOAuth: isGoogleOAuthConfigured(),
            passwordAuth: true,
        },
    });
};

/* =========================================================
   UPDATE CURRENT USER PROFILE
   ========================================================= */
export const updateProfile = async (req, res) => {
    const { name, mobile } = req.body;

    if (!name) {
        return res.status(400).json({ success: false, message: "Name is required" });
    }

    try {
        const user = await User.findById(req.user._id);
        user.name = name.trim();
        user.mobile = mobile || "";
        await user.save();

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                mobile: user.mobile,
                plan: user.plan,
                role: user.role,
                chatsUsed: user.chatsUsed,
                planExpiry: user.planExpiry,
                provider: user.provider,
            },
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   CHANGE PASSWORD FOR LOCAL ACCOUNTS
   ========================================================= */
export const changePassword = async (req, res) => {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
        return res.status(400).json({ success: false, message: "Current password and new password are required" });
    }

    try {
        const user = await User.findById(req.user._id);
        if (!user || user.provider !== "local") {
            return res.status(400).json({ success: false, message: "Password changes are available only for email/password accounts" });
        }

        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: "Current password is incorrect" });
        }

        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(newPassword, salt);
        await user.save();

        return res.status(200).json({ success: true, message: "Password updated successfully" });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};
