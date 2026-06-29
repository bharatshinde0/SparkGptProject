import { useEffect, useState } from "react";
import { Gauge } from "lucide-react";
import useStore from "../store/useStore.js";
import "./DashboardView.css";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api";

function DashboardView() {
    const { user, allChats, setCheckoutPlan, loadChat } = useStore();
    const [payments, setPayments] = useState([]);
    const [paymentsLoading, setPaymentsLoading] = useState(true);

    const PLAN_LIMITS_LOCAL = {
        "Free": 200,
        "Medium": 300,
        "Pro": "Unlimited",
    };

    // Calculate usage stats
    const limit = PLAN_LIMITS_LOCAL[user?.plan] || 200;
    const chatsUsed = user?.chatsUsed || 0;
    const isUnlimited = user?.plan === "Pro";

    const usagePercent = isUnlimited
        ? 0
        : Math.min(Math.round((chatsUsed / limit) * 100), 100);

    // Fetch user payment transactions
    useEffect(() => {
        const fetchPayments = async () => {
            try {
                const res = await fetch(`${API_BASE}/payment/history`, {
                    credentials: "include",
                });
                const data = await res.json();
                if (data.success) {
                    setPayments(data.data);
                }
            } catch (err) {
                console.error("Payment list fetch failed:", err);
            } finally {
                setPaymentsLoading(false);
            }
        };

        if (user) {
            fetchPayments();
        }
    }, [user]);

    const handleUpgradeTrigger = (plan) => {
        setCheckoutPlan(plan);
    };

    return (
        <div className="dashboardWrapperView animate-fade-in">
            {/* Header Area */}
            <div className="dashboardHeaderView">
                <div>
                    <h1 className="dbTitleMain">Workspace Dashboard</h1>
                    <p className="dbSubtitleMain">Plan usage, billing status, recent work, and account health in one calm view.</p>
                </div>
                <div className="dbBadgeContainer">
                    <span className={`dbPlanIndicator ${user?.plan.toLowerCase()}`}>
                        <Gauge size={14} />
                        {user?.plan === "Free" ? "Free Model" : user?.plan === "Pro" ? "Pro Model" : "Medium Model"}
                    </span>
                </div>
            </div>

            {/* Metrics Row */}
            <div className="dbMetricsGrid">
                {/* Usage Card */}
                <div className="dbMetricCard">
                    <span className="dbCardLabel">Prompt Usage Stats</span>
                    <div className="capUsageDetails">
                        <div className="numericCount">
                            <span className="used">{chatsUsed}</span>
                            <span className="slash">/</span>
                            <span className="total">{limit}</span>
                        </div>
                        <span className="descText">Prompts dispatched on today's active cluster.</span>
                    </div>

                    {!isUnlimited && (
                        <div className="progressBarWrapper">
                            <div className="progressBarTrack">
                                <div className="progressBarFill" style={{ width: `${usagePercent}%` }}></div>
                            </div>
                            <span className="progressBarPercent">{usagePercent}% Capacity Used</span>
                        </div>
                    )}
                    {isUnlimited && (
                        <div className="unlimitedNotice">
                            <i className="fa-solid fa-infinity"></i>
                            <span>Enterprise computational bandwidth fully active.</span>
                        </div>
                    )}
                </div>

                {/* Sub Card */}
                <div className="dbMetricCard">
                    <span className="dbCardLabel">Billing & Expiry</span>
                    <div className="billingOverview">
                        <div className="billingStatusText">
                            <span className="statusVal">Active</span>
                            <span className="statusDate">
                                {user?.planExpiry 
                                    ? `Expires: ${new Date(user.planExpiry).toLocaleDateString()}` 
                                    : "No expiration threshold configured."}
                            </span>
                        </div>
                        <span className="paymentProcessorLabel">Payment Gateway: Razorpay (INR)</span>
                    </div>
                    {user?.plan !== "Pro" && (
                        <button className="dbUpgradeBtnAction" onClick={() => handleUpgradeTrigger("Pro")}>
                            <i className="fa-solid fa-crown"></i>
                            <span>Upgrade to Pro Workspace</span>
                        </button>
                    )}
                </div>

                {/* Cluster Speed Card */}
                <div className="dbMetricCard">
                    <span className="dbCardLabel">Cluster Parameters</span>
                    <div className="dbClusterDetails">
                        <div className="detailFieldRow">
                            <span>Priority Speeds</span>
                            <span className="val c-indigo">{user?.plan === "Pro" ? "Priority lane" : user?.plan === "Medium" ? "Fast lane" : "Standard lane"}</span>
                        </div>
                        <div className="detailFieldRow">
                            <span>Role Allocation</span>
                            <span className="val">{user?.role}</span>
                        </div>
                        <div className="detailFieldRow">
                            <span>Routing Path</span>
                            <span className="val">Configured provider</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main content grid split */}
            <div className="dbMainLayoutGrid">
                {/* Recent conversations */}
                <div className="dbContentBlock">
                    <div className="blockHeader">
                        <h3>Recent History</h3>
                    </div>
                    <div className="blockBody">
                        {allChats.length === 0 ? (
                            <div className="emptyBlockState">
                                <i className="fa-regular fa-message blockEmptyIcon"></i>
                                <p>No prompt history found on this server. Initialize a thread.</p>
                            </div>
                        ) : (
                            <div className="recentThreadsList">
                                {allChats.slice(0, 5).map((chat) => (
                                    <div 
                                        key={chat._id} 
                                        className="recentThreadRow"
                                        onClick={() => loadChat(chat._id)}
                                    >
                                        <div className="rowLeft">
                                            <i className="fa-regular fa-message chatIconRow"></i>
                                            <div className="meta">
                                                <span className="titleText">{chat.title}</span>
                                                <span className="categoryBadgeRow">{chat.category}</span>
                                            </div>
                                        </div>
                                        <span className="rowDate">
                                            {new Date(chat.updatedAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Billing records */}
                <div className="dbContentBlock">
                    <div className="blockHeader">
                        <h3>Billing Records</h3>
                    </div>
                    <div className="blockBody">
                        {paymentsLoading ? (
                            <div className="emptyBlockState">
                                <i className="fa-solid fa-spinner fa-spin blockEmptyIcon"></i>
                                <p>Loading transaction registers...</p>
                            </div>
                        ) : payments.length === 0 ? (
                            <div className="emptyBlockState">
                                <i className="fa-solid fa-receipt blockEmptyIcon"></i>
                                <p>No payment receipts recorded on this account.</p>
                            </div>
                        ) : (
                            <div className="recentThreadsList">
                                {payments.map((p) => (
                                    <div key={p._id} className="recentThreadRow noHover">
                                        <div className="rowLeft">
                                            <i className="fa-solid fa-file-invoice-dollar invoiceIconRow"></i>
                                            <div className="meta">
                                                <span className="titleText">Upgrade to {p.planType} Plan</span>
                                                <span className="invoiceStatusBadge">{p.status}</span>
                                            </div>
                                        </div>
                                        <div className="rowRightText">
                                            <span className="amt">₹{p.amount}.00</span>
                                            <span className="date">{new Date(p.createdAt).toLocaleDateString()}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Pricing Comparison Cards for In-App Dashboard view */}
            <div className="dashboardPricingSection">
                <div className="pricingSectionHeader">
                    <span>Plan comparison</span>
                    <h2 className="dpSectionTitle">Upgrade when your workspace needs more speed and capacity</h2>
                    <p>Compare daily limits, response priority, organization tools, and archive depth before choosing a plan.</p>
                </div>
                <div className="planValueStrip">
                    <div>
                        <strong>200 → 300+</strong>
                        <span>More daily prompts for active work sessions.</span>
                    </div>
                    <div>
                        <strong>Faster routing</strong>
                        <span>Medium and Pro prioritize response throughput.</span>
                    </div>
                    <div>
                        <strong>Full archive</strong>
                        <span>Keep prompts, notes, documents, and billing records organized.</span>
                    </div>
                </div>
                <div className="dpPlansGrid">
                    {/* Free Plan */}
                    <div className={`dpPlanCard ${user?.plan === "Free" ? "active" : ""}`}>
                        {user?.plan === "Free" && <span className="currentIndicatorBadge">Active Plan</span>}
                        <h4>Free Plan</h4>
                        <p className="desc">For lightweight everyday work.</p>
                        <div className="price">₹0<span>/month</span></div>
                        <ul className="dpFeaturesList">
                            <li>200 chats per day capacity</li>
                            <li>Basic model access</li>
                            <li>Essential library storage</li>
                        </ul>
                    </div>

                    {/* Medium Plan */}
                    <div className={`dpPlanCard ${user?.plan === "Medium" ? "active" : ""}`}>
                        {user?.plan === "Medium" && <span className="currentIndicatorBadge">Active Plan</span>}
                        <h4>Medium Plan</h4>
                        <p className="desc">Advanced tools for daily builders and writers.</p>
                        <div className="price">₹299<span>/month</span></div>
                        <ul className="dpFeaturesList">
                            <li>300 chats per day capacity</li>
                            <li>Priority model pipeline speeds</li>
                            <li>Enhanced context memory index</li>
                        </ul>
                        {user?.plan === "Free" ? (
                            <button className="dpCardUpgradeBtn" onClick={() => handleUpgradeTrigger("Medium")}>
                                Upgrade to Medium
                            </button>
                        ) : user?.plan === "Medium" ? (
                            <button className="dpCardUpgradeBtn disabled" disabled>Currently Active</button>
                        ) : (
                            <button className="dpCardUpgradeBtn secondary" onClick={() => handleUpgradeTrigger("Medium")}>Downgrade to Medium</button>
                        )}
                    </div>

                    {/* Pro Plan */}
                    <div className={`dpPlanCard proPlanCard ${user?.plan === "Pro" ? "active" : ""}`}>
                        {user?.plan === "Pro" && <span className="currentIndicatorBadge gold">Active Plan</span>}
                        <h4>Pro Workspace</h4>
                        <p className="desc">Unlimited usage with the fastest workspace priority.</p>
                        <div className="price">₹999<span>/month</span></div>
                        <ul className="dpFeaturesList">
                            <li>Unlimited prompt completions</li>
                            <li>Fastest computational paths</li>
                            <li>Priority debugger tools</li>
                            <li>Permanent cloud database archive</li>
                        </ul>
                        {user?.plan === "Pro" ? (
                            <button className="dpCardUpgradeBtn disabled" disabled>Currently Active</button>
                        ) : (
                            <button className="dpCardUpgradeBtn pro" onClick={() => handleUpgradeTrigger("Pro")}>
                                Upgrade to Pro
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default DashboardView;
