import { useState } from "react";
import { CreditCard, Crown, Gauge, ShieldCheck } from "lucide-react";
import useStore from "../store/useStore.js";
import "./SettingsView.css";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api";

function SettingsView() {
    const { user, setUser, logout, setCheckoutPlan, theme, setTheme } = useStore();

    const [name, setName] = useState(user?.name || "");
    const [email] = useState(user?.email || "");
    const [mobile, setMobile] = useState(user?.mobile || "");
    const [oldPassword, setOldPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [emailAlerts, setEmailAlerts] = useState(true);
    const [smsAlerts, setSmsAlerts] = useState(false);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const planLimit = user?.plan === "Pro" ? "Unlimited" : user?.plan === "Medium" ? "300/day" : "200/day";

    const handleProfileSubmit = async (event) => {
        event.preventDefault();
        setLoading(true);
        setMessage("");
        setError("");

        try {
            const res = await fetch(`${API_BASE}/auth/profile`, {
                method: "PUT",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, mobile }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) throw new Error(data.message || "Profile update failed");
            setUser(data.user);
            setMessage("Profile settings successfully saved.");
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handlePasswordChange = async (event) => {
        event.preventDefault();
        if (!oldPassword || !newPassword) {
            setError("Current password and new password are required.");
            return;
        }

        setLoading(true);
        setMessage("");
        setError("");

        try {
            const res = await fetch(`${API_BASE}/auth/password`, {
                method: "PUT",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ currentPassword: oldPassword, newPassword }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) throw new Error(data.message || "Password update failed");
            setMessage("Password changed successfully.");
            setOldPassword("");
            setNewPassword("");
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleCancelSubscription = () => {
        setError("");
        setMessage("Cancellation requires a live Razorpay subscription workflow or admin billing action. No plan changes were applied.");
    };

    return (
        <div className="settingsWrapperView animate-fade-in">
            <div className="settingsHeaderView">
                <div>
                    <h1 className="setMainTitle">Settings</h1>
                    <p className="setMainSubtitle">Manage profile, security, billing, and notification preferences.</p>
                </div>
            </div>

            {error && <div className="setAlertBox error">{error}</div>}
            {message && <div className="setAlertBox success">{message}</div>}

            <div className="setGridLayout">
                <div className="setCard glassmorphism">
                    <h3 className="setCardTitle"><i className="fa-regular fa-user"></i> Profile Settings</h3>
                    <form onSubmit={handleProfileSubmit} className="setForm">
                        <div className="setField">
                            <label>Full Name</label>
                            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
                        </div>
                        <div className="setField">
                            <label>Email Address</label>
                            <input type="email" value={email} disabled />
                            <span className="setHelperText">Email is managed by the active authentication provider.</span>
                        </div>
                        <div className="setField">
                            <label>Phone Number</label>
                            <input type="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="9876543210" />
                        </div>
                        <button type="submit" className="setSubmitBtn" disabled={loading}>
                            {loading ? <i className="fa-solid fa-spinner fa-spin"></i> : "Save Profile"}
                        </button>
                    </form>
                </div>

                <div className="setCard glassmorphism">
                    <h3 className="setCardTitle"><i className="fa-solid fa-shield-halved"></i> Password Security</h3>
                    <form onSubmit={handlePasswordChange} className="setForm">
                        <div className="setField">
                            <label>Current Password</label>
                            <input type="password" placeholder="Current password" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} />
                        </div>
                        <div className="setField">
                            <label>New Password</label>
                            <input type="password" placeholder="New password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                        </div>
                        <button type="submit" className="setSubmitBtn" disabled={loading}>
                            {loading ? <i className="fa-solid fa-spinner fa-spin"></i> : "Update Password"}
                        </button>
                    </form>
                </div>

                <div className="setCard glassmorphism">
                    <h3 className="setCardTitle"><i className="fa-regular fa-credit-card"></i> Plan & Billing</h3>
                    <div className="setBillingInfo">
                        <div className="billingPlanHero">
                            <div className={`billingIcon ${user?.plan?.toLowerCase()}`}>
                                {user?.plan === "Pro" ? <Crown size={22} /> : <CreditCard size={22} />}
                            </div>
                            <div>
                                <span className="billingEyebrow">Current subscription</span>
                                <strong>{user?.plan} Plan</strong>
                                <p>{user?.planExpiry ? `Renews through ${new Date(user.planExpiry).toLocaleDateString()}` : "No paid renewal scheduled."}</p>
                            </div>
                        </div>

                        <div className="billingDetailGrid">
                            <div>
                                <Gauge size={16} />
                                <span>Daily usage</span>
                                <strong>{planLimit}</strong>
                            </div>
                            <div>
                                <ShieldCheck size={16} />
                                <span>Role</span>
                                <strong>{user?.role}</strong>
                            </div>
                            <div>
                                <CreditCard size={16} />
                                <span>Gateway</span>
                                <strong>Razorpay INR</strong>
                            </div>
                        </div>

                        <div className="billingActionDesc">
                            <p>{user?.plan === "Free"
                                ? "Free includes generous daily access. Upgrade when you need faster responses and premium workspace tools."
                                : "Your plan is activated after secure Razorpay verification and stored in your billing records."}</p>
                            <div className="billingBenefitList">
                                <span><i className="fa-solid fa-bolt"></i> Faster response priority</span>
                                <span><i className="fa-solid fa-layer-group"></i> Larger daily workspace capacity</span>
                                <span><i className="fa-solid fa-box-archive"></i> Better library organization</span>
                            </div>
                            <div className="doubleBtnRowSettings">
                                {user?.plan !== "Pro" && (
                                    <button className="setBillingBtn" onClick={() => setCheckoutPlan("Pro")}>
                                        Upgrade to Pro (₹999)
                                    </button>
                                )}
                                {user?.plan === "Free" && (
                                    <button className="setBillingBtn secondary" onClick={() => setCheckoutPlan("Medium")}>
                                        Choose Medium
                                    </button>
                                )}
                                {user?.plan !== "Free" && (
                                    <>
                                        <button className="setBillingBtn secondary" onClick={() => setCheckoutPlan(user?.plan === "Pro" ? "Medium" : "Pro")}>
                                            {user?.plan === "Pro" ? "Change to Medium" : "Upgrade to Pro"}
                                        </button>
                                        <button className="setBillingBtn cancel" onClick={handleCancelSubscription}>
                                            Cancel Subscription
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="setCard glassmorphism">
                    <h3 className="setCardTitle"><i className="fa-regular fa-bell"></i> Preferences</h3>
                    <div className="setTogglesList">
                        <div className="toggleOptionSettings">
                            <div className="meta">
                                <span className="lbl">Workspace Theme</span>
                                <span className="sub">Light stays the premium default; dark is available for late work.</span>
                            </div>
                            <div className="themeSegmentControl">
                                <button type="button" className={theme === "light" ? "active" : ""} onClick={() => setTheme("light")}>Light</button>
                                <button type="button" className={theme === "dark" ? "active" : ""} onClick={() => setTheme("dark")}>Dark</button>
                            </div>
                        </div>

                        <div className="toggleOptionSettings">
                            <div className="meta">
                                <span className="lbl">Email Notifications</span>
                                <span className="sub">Receive invoices, password alerts, and workspace summaries.</span>
                            </div>
                            <label className="switchSet">
                                <input type="checkbox" checked={emailAlerts} onChange={(e) => setEmailAlerts(e.target.checked)} />
                                <span className="sliderSet"></span>
                            </label>
                        </div>

                        <div className="toggleOptionSettings">
                            <div className="meta">
                                <span className="lbl">SMS Transaction Logs</span>
                                <span className="sub">Receive mobile alerts for billing and security events.</span>
                            </div>
                            <label className="switchSet">
                                <input type="checkbox" checked={smsAlerts} onChange={(e) => setSmsAlerts(e.target.checked)} />
                                <span className="sliderSet"></span>
                            </label>
                        </div>
                    </div>
                </div>

                <div className="setCard glassmorphism fullWidthCard">
                    <h3 className="setCardTitle"><i className="fa-solid fa-right-from-bracket"></i> Close Active Workspace</h3>
                    <div className="logoutFooterRow">
                        <p>End this HttpOnly cookie session and return to the secure login screen.</p>
                        <button className="settingsLogoutTriggerBtn" onClick={logout}>
                            Close Active Session
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default SettingsView;
