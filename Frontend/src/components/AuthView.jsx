import { useEffect, useRef, useState } from "react";
import {
    ArrowRight,
    BadgeCheck,
    BookOpenText,
    Building2,
    Check,
    CreditCard,
    Fingerprint,
    KeyRound,
    Layers3,
    LockKeyhole,
    MessageSquareText,
    Search,
    ShieldCheck,
    Sparkles,
} from "lucide-react";
import useStore from "../store/useStore.js";
import "./AuthView.css";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api";
const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || "").trim();

const readJson = async (response) => {
    try {
        return await response.json();
    } catch {
        return {};
    }
};

const isUsableGoogleClientId = (clientId) => {
    const normalized = clientId.toLowerCase();

    return Boolean(clientId)
        && clientId.endsWith(".apps.googleusercontent.com")
        && !normalized.includes("your_")
        && !normalized.includes("replace_")
        && normalized !== "google_client_id";
};

const plans = [
    {
        id: "Free",
        name: "Free Plan",
        price: "0",
        features: ["200 chats/day", "Basic model", "Limited storage"],
    },
    {
        id: "Medium",
        name: "Medium Plan",
        price: "299",
        featured: true,
        features: ["300 chats/day", "Faster responses", "More memory", "Better model"],
    },
    {
        id: "Pro",
        name: "Pro Plan",
        price: "999",
        features: ["Unlimited chats", "Fastest model", "Premium tools", "Full library", "Priority access"],
    },
];

const productHighlights = [
    { icon: Search, label: "Searchable memory", text: "Find conversations, notes, prompts, and files from one command surface." },
    { icon: Layers3, label: "Organized workspace", text: "Pin, favorite, save, and revisit important work without a chatbot-style layout." },
    { icon: LockKeyhole, label: "Secure access", text: "HttpOnly sessions, protected routes, and plan-aware workspace controls." },
];

function AuthView() {
    const { setUser, setCheckoutPlan } = useStore();
    const googleButtonRef = useRef(null);
    const [isLogin, setIsLogin] = useState(true);
    const [authMode, setAuthMode] = useState("credentials");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [info, setInfo] = useState("");
    const [pendingPlan, setPendingPlan] = useState(null);
    const [googleOAuthEnabled, setGoogleOAuthEnabled] = useState(false);

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [mobile, setMobile] = useState("");
    const [resetCodeSent, setResetCodeSent] = useState(false);
    const [resetCode, setResetCode] = useState("");
    const [newPassword, setNewPassword] = useState("");

    const showMessage = (nextError = "", nextInfo = "") => {
        setError(nextError);
        setInfo(nextInfo);
    };

    const finishLogin = (user) => {
        setUser(user);
        if (pendingPlan && pendingPlan !== "Free") {
            setCheckoutPlan(pendingPlan);
        }
    };

    useEffect(() => {
        let alive = true;

        const loadAuthCapabilities = async () => {
            if (!isUsableGoogleClientId(GOOGLE_CLIENT_ID)) {
                setGoogleOAuthEnabled(false);
                return;
            }

            try {
                const res = await fetch(`${API_BASE}/auth/capabilities`, {
                    credentials: "include",
                });
                const data = await readJson(res);

                if (alive) {
                    setGoogleOAuthEnabled(Boolean(res.ok && data.success && data.capabilities?.googleOAuth));
                }
            } catch {
                if (alive) {
                    setGoogleOAuthEnabled(false);
                }
            }
        };

        loadAuthCapabilities();

        return () => {
            alive = false;
        };
    }, []);

    useEffect(() => {
        if (!googleOAuthEnabled || !googleButtonRef.current) return;

        const initializeGoogle = () => {
            if (!window.google?.accounts?.id || !googleButtonRef.current) return;
            window.google.accounts.id.initialize({
                client_id: GOOGLE_CLIENT_ID,
                callback: async (response) => {
                    showMessage("");
                    setLoading(true);
                    try {
                        const res = await fetch(`${API_BASE}/auth/google`, {
                            method: "POST",
                            credentials: "include",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ credential: response.credential }),
                        });
                        const data = await readJson(res);
                        if (!res.ok || !data.success) throw new Error(data.message || "Google sign-in failed");
                        finishLogin(data.user);
                    } catch (err) {
                        showMessage(err.message);
                    } finally {
                        setLoading(false);
                    }
                },
            });
            googleButtonRef.current.innerHTML = "";
            window.google.accounts.id.renderButton(googleButtonRef.current, {
                theme: "outline",
                size: "large",
                type: "standard",
                shape: "rectangular",
                text: "continue_with",
                width: 360,
            });
        };

        if (window.google?.accounts?.id) {
            initializeGoogle();
            return;
        }

        const existingScript = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
        if (existingScript) {
            existingScript.addEventListener("load", initializeGoogle, { once: true });
            return;
        }

        const script = document.createElement("script");
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true;
        script.defer = true;
        script.onload = initializeGoogle;
        document.body.appendChild(script);
    }, [googleOAuthEnabled, pendingPlan]);

    const handleCredentialsAuth = async (event) => {
        event.preventDefault();
        showMessage("");
        setLoading(true);

        const endpoint = isLogin ? "/auth/login" : "/auth/register";
        const body = isLogin ? { email, password } : { name, email, password, mobile };

        try {
            const res = await fetch(`${API_BASE}${endpoint}`, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });
            const data = await readJson(res);
            if (!res.ok || !data.success) throw new Error(data.message || "Authentication failed");
            finishLogin(data.user);
        } catch (err) {
            showMessage(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleForgotPassword = async (event) => {
        event.preventDefault();
        showMessage("");
        setLoading(true);

        try {
            const res = await fetch(`${API_BASE}/auth/forgot-password`, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email }),
            });
            const data = await readJson(res);
            if (!res.ok || !data.success) throw new Error(data.message || "Unable to send reset code");
            setResetCodeSent(true);
            showMessage("", data.message || "Reset code sent to your email.");
        } catch (err) {
            showMessage(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleResetPassword = async (event) => {
        event.preventDefault();
        showMessage("");
        setLoading(true);

        try {
            const res = await fetch(`${API_BASE}/auth/reset-password`, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, code: resetCode, newPassword }),
            });
            const data = await readJson(res);
            if (!res.ok || !data.success) throw new Error(data.message || "Password reset failed");
            setAuthMode("credentials");
            setIsLogin(true);
            setResetCodeSent(false);
            setResetCode("");
            setNewPassword("");
            showMessage("", "Password updated. Sign in with your new password.");
        } catch (err) {
            showMessage(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handlePlanClick = (plan) => {
        setPendingPlan(plan.id);
        setAuthMode("credentials");
        if (plan.id === "Free") {
            setIsLogin(false);
            showMessage("", "Create a free account to activate the Free plan.");
            return;
        }
        showMessage("", `Sign in or create an account to continue to ${plan.name} checkout.`);
    };

    return (
        <main className="authShell">
            <section className="authStoryPanel">
                <nav className="authBrandRow">
                    <div className="brandMark"><Sparkles size={18} /></div>
                    <div>
                        <strong>SparkGPT</strong>
                        <span>Premium productivity OS</span>
                    </div>
                </nav>

                <div className="storyContent">
                    <div className="eyebrow"><ShieldCheck size={15} /> Secure workspace platform</div>
                    <h1>One calm command center for conversations, knowledge, and billing.</h1>
                    <p>
                        Built like a modern SaaS dashboard: structured projects, searchable memory,
                        plan controls, and fast AI-assisted work without the usual chatbot skin.
                    </p>
                    <div className="trustRail">
                        <span><BadgeCheck size={15} /> Protected sessions</span>
                        <span><BookOpenText size={15} /> Saved knowledge library</span>
                        <span><CreditCard size={15} /> INR billing controls</span>
                    </div>
                </div>

                <div className="productPreview">
                    <div className="previewTopbar">
                        <span>Workspace overview</span>
                        <BadgeCheck size={17} />
                    </div>
                    <div className="previewGrid">
                        <div className="previewMetric">
                            <span>Usage</span>
                            <strong>184 / 300</strong>
                            <div className="metricTrack"><i style={{ width: "61%" }} /></div>
                        </div>
                        <div className="previewMetric">
                            <span>Plan</span>
                            <strong>Medium</strong>
                            <div className="statusLine"><Check size={14} /> Active billing</div>
                        </div>
                    </div>
                    <div className="previewList">
                        {["Pinned strategy brief", "Quarterly launch notes", "Saved prompt library"].map((item) => (
                            <div key={item}>
                                <span>{item}</span>
                                <ArrowRight size={14} />
                            </div>
                        ))}
                    </div>
                </div>

                <div className="featureCardGrid">
                    {productHighlights.map((item) => {
                        const Icon = item.icon;
                        return (
                            <article key={item.label} className="featureCard">
                                <Icon size={18} />
                                <strong>{item.label}</strong>
                                <p>{item.text}</p>
                            </article>
                        );
                    })}
                </div>

                <div className="featureStrip">
                    <span><Building2 size={15} /> Startup dashboard feel</span>
                    <span><MessageSquareText size={15} /> Searchable conversations</span>
                    <span><CreditCard size={15} /> Razorpay INR billing</span>
                </div>
            </section>

            <section className="authActionPanel">
                <div className="authCard">
                    {error && <div className="authNotice error">{error}</div>}
                    {info && <div className="authNotice success">{info}</div>}

                    {authMode === "credentials" && (
                        <form className="authForm" onSubmit={handleCredentialsAuth}>
                            <div className="formHeading">
                                <KeyRound size={20} />
                                <div>
                                    <h2>{isLogin ? "Welcome back" : "Create your workspace"}</h2>
                                    <p>{isLogin ? "Sign in to continue your operating rhythm." : "Start with Free, upgrade when the workload grows."}</p>
                                </div>
                            </div>

                            {!isLogin && (
                                <label>
                                    Full name
                                    <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex Rivera" required />
                                </label>
                            )}
                            <label>
                                Email address
                                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="alex@company.com" required />
                            </label>
                            {!isLogin && (
                                <label>
                                    Phone Number
                                    <input type="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="9876543210" />
                                </label>
                            )}
                            <label>
                                <span className="labelRow">
                                    Password
                                    {isLogin && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setAuthMode("forgot-password");
                                                showMessage("");
                                            }}
                                        >
                                            Forgot?
                                        </button>
                                    )}
                                </span>
                                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimum 8 characters" required />
                            </label>
                            <button className="primaryAuthButton" disabled={loading}>
                                {loading ? "Please wait..." : isLogin ? "Login" : "Signup"} <ArrowRight size={16} />
                            </button>
                            <button className="switchAuthButton" type="button" onClick={() => setIsLogin(!isLogin)}>
                                {isLogin ? "Need an account? Create one" : "Already have an account? Login"}
                            </button>
                        </form>
                    )}

                    {authMode === "forgot-password" && (
                        <form className="authForm" onSubmit={resetCodeSent ? handleResetPassword : handleForgotPassword}>
                            <div className="formHeading">
                                <Fingerprint size={20} />
                                <div>
                                    <h2>Reset password</h2>
                                    <p>Confirm your email, then set a new password.</p>
                                </div>
                            </div>
                            <label>
                                Email address
                                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="alex@company.com" required />
                            </label>
                            {resetCodeSent && (
                                <>
                                    <label>
                                        Reset code
                                        <input value={resetCode} onChange={(e) => setResetCode(e.target.value)} placeholder="6-digit code" required />
                                    </label>
                                    <label>
                                        New password
                                        <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New secure password" required />
                                    </label>
                                </>
                            )}
                            <button className="primaryAuthButton" disabled={loading}>
                                {loading ? "Please wait..." : resetCodeSent ? "Update password" : "Send reset code"} <ArrowRight size={16} />
                            </button>
                            <button className="switchAuthButton" type="button" onClick={() => setAuthMode("credentials")}>Back to login</button>
                        </form>
                    )}

                    {googleOAuthEnabled && (
                        <>
                            <div className="authDivider"><span>or</span></div>
                            <div ref={googleButtonRef} className="googleSlot" />
                        </>
                    )}
                </div>

                <div className="pricingPanel">
                    {plans.map((plan) => (
                        <button key={plan.id} className={`planCard ${plan.featured ? "featured" : ""}`} onClick={() => handlePlanClick(plan)}>
                            {plan.featured && <span className="planBadge">Popular</span>}
                            <span>{plan.name}</span>
                            <strong>₹{plan.price}<small>/month</small></strong>
                            <ul>
                                {plan.features.map((feature) => <li key={feature}><Check size={13} /> {feature}</li>)}
                            </ul>
                        </button>
                    ))}
                </div>
            </section>
        </main>
    );
}

export default AuthView;
