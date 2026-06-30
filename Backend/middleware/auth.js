import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Session from "../models/Session.js";

const requireSecret = (name, fallback) => {
    const value = process.env[name];
    if (!value && process.env.NODE_ENV === "production") {
        throw new Error(`${name} must be configured in production`);
    }
    return value || fallback;
};

// Helper to sign access token
export const generateAccessToken = (id) => {
    return jwt.sign({ id }, requireSecret("JWT_SECRET", "dev_jwt_secret_spark_change_me"), {
        expiresIn: "15m", // 15 mins short lived
    });
};

// Helper to sign refresh token
export const generateRefreshToken = (id) => {
    return jwt.sign({ id }, requireSecret("REFRESH_SECRET", "dev_refresh_secret_spark_change_me"), {
        expiresIn: "30d", // 30 days long lived
    });
};

const cookieSameSite = (process.env.COOKIE_SAMESITE || (process.env.NODE_ENV === "production" ? "none" : "lax")).toLowerCase();

// Secure Cookie settings
export const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" || cookieSameSite === "none",
    sameSite: cookieSameSite,
};

export const PLAN_LIMITS = {
    Free: 200,
    Medium: 300,
    Pro: Number.MAX_SAFE_INTEGER,
};

export const getPlanLimit = (plan = "Free") => PLAN_LIMITS[plan] || PLAN_LIMITS.Free;

export const normalizePlanIfExpired = async (user) => {
    if (user.planExpiry && new Date(user.planExpiry) < new Date()) {
        user.plan = "Free";
        user.chatsUsed = 0;
        user.planExpiry = null;
        await user.save();
    }
    return user;
};

export const protect = async (req, res, next) => {
    let token = req.cookies?.accessToken;

    // Support Authorization headers as secondary fallback
    if (!token && req.headers.authorization && req.headers.authorization.startsWith("Bearer")) {
        token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
        // Access token is missing, attempt to silently refresh using the refresh cookie
        return handleSilentRefresh(req, res, next);
    }

    try {
        const decoded = jwt.verify(token, requireSecret("JWT_SECRET", "dev_jwt_secret_spark_change_me"));
        let user = await User.findById(decoded.id).select("-password");

        if (!user) {
            return res.status(401).json({ success: false, message: "Authorized account no longer exists" });
        }

        user = await normalizePlanIfExpired(user);

        req.user = user;
        return next();
    } catch (error) {
        if (error.name === "TokenExpiredError") {
            // Access token has expired, try silent refresh
            return handleSilentRefresh(req, res, next);
        }
        console.error("JWT Verification error:", error);
        return res.status(401).json({ success: false, message: "Session token verification failed" });
    }
};

export const optionalProtect = async (req, res, next) => {
    let token = req.cookies?.accessToken;

    if (!token && req.headers.authorization && req.headers.authorization.startsWith("Bearer")) {
        token = req.headers.authorization.split(" ")[1];
    }

    if (!token && !req.cookies?.refreshToken) {
        req.user = null;
        return next();
    }

    if (!token) {
        return handleOptionalSilentRefresh(req, res, next);
    }

    try {
        const decoded = jwt.verify(token, requireSecret("JWT_SECRET", "dev_jwt_secret_spark_change_me"));
        let user = await User.findById(decoded.id).select("-password");

        if (!user) {
            req.user = null;
            return next();
        }

        user = await normalizePlanIfExpired(user);

        req.user = user;
        return next();
    } catch (error) {
        if (error.name === "TokenExpiredError") {
            return handleOptionalSilentRefresh(req, res, next);
        }

        res.clearCookie("accessToken", cookieOptions);
        res.clearCookie("refreshToken", cookieOptions);
        req.user = null;
        return next();
    }
};

// Handle silent token refresh via HTTPOnly cookies
const handleSilentRefresh = async (req, res, next) => {
    const refreshToken = req.cookies?.refreshToken;

    if (!refreshToken) {
        return res.status(401).json({ success: false, message: "Session expired. Credentials required." });
    }

    try {
        // Verify refresh token signature
        const decoded = jwt.verify(refreshToken, requireSecret("REFRESH_SECRET", "dev_refresh_secret_spark_change_me"));

        // Check if session exists in DB
        const savedSession = await Session.findOne({ userId: decoded.id, refreshToken });
        if (!savedSession) {
            return res.status(401).json({ success: false, message: "Session revoked or unauthorized" });
        }

        let user = await User.findById(decoded.id).select("-password");
        if (!user) {
            return res.status(401).json({ success: false, message: "Session user not found" });
        }

        user = await normalizePlanIfExpired(user);

        // Automatically issue a new accessToken cookie
        const newAccessToken = generateAccessToken(user._id);
        res.cookie("accessToken", newAccessToken, { ...cookieOptions, maxAge: 15 * 60 * 1000 }); // 15m

        req.user = user;
        return next();
    } catch (err) {
        console.error("Refresh token rotation error:", err);
        return res.status(401).json({ success: false, message: "Session validation failed" });
    }
};

const handleOptionalSilentRefresh = async (req, res, next) => {
    const refreshToken = req.cookies?.refreshToken;

    if (!refreshToken) {
        req.user = null;
        return next();
    }

    try {
        const decoded = jwt.verify(refreshToken, requireSecret("REFRESH_SECRET", "dev_refresh_secret_spark_change_me"));
        const savedSession = await Session.findOne({ userId: decoded.id, refreshToken });

        if (!savedSession) {
            res.clearCookie("accessToken", cookieOptions);
            res.clearCookie("refreshToken", cookieOptions);
            req.user = null;
            return next();
        }

        let user = await User.findById(decoded.id).select("-password");
        if (!user) {
            res.clearCookie("accessToken", cookieOptions);
            res.clearCookie("refreshToken", cookieOptions);
            req.user = null;
            return next();
        }

        user = await normalizePlanIfExpired(user);

        const newAccessToken = generateAccessToken(user._id);
        res.cookie("accessToken", newAccessToken, { ...cookieOptions, maxAge: 15 * 60 * 1000 });

        req.user = user;
        return next();
    } catch (err) {
        res.clearCookie("accessToken", cookieOptions);
        res.clearCookie("refreshToken", cookieOptions);
        req.user = null;
        return next();
    }
};

// Role-based Access Middleware
export const authorizeRoles = (...roles) => {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: `Forbidden: Access restricted to roles: [${roles.join(", ")}]`,
            });
        }
        next();
    };
};

export const authorizePlans = (...plans) => {
    return (req, res, next) => {
        if (!req.user || !plans.includes(req.user.plan)) {
            return res.status(403).json({
                success: false,
                message: `Plan access required: ${plans.join(", ")}`,
            });
        }
        next();
    };
};
