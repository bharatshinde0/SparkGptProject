import { useEffect, useState } from "react";
import { CheckCircle2, CreditCard, Landmark, Loader2, Smartphone, X } from "lucide-react";
import useStore from "../store/useStore.js";
import "./PaymentModal.css";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api";
const planDetails = {
    Medium: {
        amount: 299,
        features: ["300 chats/day", "Faster responses", "More memory", "Better model"],
    },
    Pro: {
        amount: 999,
        features: ["Unlimited chats", "Fastest model", "Premium tools", "Full library", "Priority access"],
    },
};

function PaymentModal({ plan, onClose }) {
    const { user, setUser, setActiveTab } = useStore();
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState("ready");
    const [error, setError] = useState("");
    const [paymentConfig, setPaymentConfig] = useState({ merchantUpi: null, razorpayConfigured: true });
    const details = planDetails[plan] || planDetails.Medium;

    useEffect(() => {
        let alive = true;

        const loadPaymentConfig = async () => {
            try {
                const res = await fetch(`${API_BASE}/payment/config`, {
                    credentials: "include",
                });
                const data = await res.json();
                if (alive && data.success) {
                    setPaymentConfig({
                        merchantUpi: data.merchantUpi,
                        razorpayConfigured: data.razorpayConfigured,
                    });
                }
            } catch (err) {
                if (alive) {
                    setError("Payment configuration could not be loaded. Please try again.");
                }
            }
        };

        loadPaymentConfig();
        return () => {
            alive = false;
        };
    }, []);

    const loadRazorpayScript = () => new Promise((resolve) => {
        if (window.Razorpay) {
            resolve(true);
            return;
        }
        const script = document.createElement("script");
        script.src = "https://checkout.razorpay.com/v1/checkout.js";
        script.onload = () => resolve(true);
        script.onerror = () => resolve(false);
        document.body.appendChild(script);
    });

    const startCheckout = async () => {
        setLoading(true);
        setError("");

        try {
            const orderRes = await fetch(`${API_BASE}/payment/order`, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ plan }),
            });
            const order = await orderRes.json();
            if (!orderRes.ok || !order.success) throw new Error(order.message || "Unable to create payment order");
            const merchantUpi = order.notes?.merchantUpi || paymentConfig.merchantUpi || "not-configured";

            const loaded = await loadRazorpayScript();
            if (!loaded) throw new Error("Razorpay checkout could not be loaded. Check network access and try again.");

            const checkout = new window.Razorpay({
                key: order.key,
                amount: order.amount,
                currency: order.currency,
                name: "SparkGPT",
                description: `${plan} monthly subscription`,
                order_id: order.orderId,
                notes: {
                    merchantUpi,
                    plan,
                },
                prefill: {
                    name: user?.name || "",
                    email: user?.email || "",
                    contact: user?.mobile || "",
                },
                method: {
                    upi: true,
                    card: true,
                    netbanking: true,
                    wallet: true,
                },
                theme: { color: "#4F46E5" },
                handler: async (response) => {
                    setStatus("verifying");
                    try {
                        const verifyRes = await fetch(`${API_BASE}/payment/verify`, {
                            method: "POST",
                            credentials: "include",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                razorpay_order_id: response.razorpay_order_id,
                                razorpay_payment_id: response.razorpay_payment_id,
                                razorpay_signature: response.razorpay_signature,
                                plan,
                            }),
                        });
                        const verified = await verifyRes.json();
                        if (!verifyRes.ok || !verified.success) throw new Error(verified.message || "Payment verification failed");
                        setUser(verified.user);
                        setStatus("success");
                        setActiveTab("dashboard");
                        setTimeout(onClose, 1600);
                    } catch (err) {
                        setStatus("ready");
                        setError(err.message);
                    }
                },
                modal: {
                    ondismiss: () => {
                        setLoading(false);
                    },
                },
            });

            checkout.on("payment.failed", (response) => {
                setLoading(false);
                setStatus("ready");
                setError(response.error?.description || "Payment failed. No plan changes were applied.");
            });

            checkout.open();
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="paymentOverlay">
            <section className="paymentSheet">
                <button className="paymentClose" onClick={onClose} aria-label="Close payment dialog">
                    <X size={18} />
                </button>

                {status === "success" ? (
                    <div className="paymentState">
                        <CheckCircle2 size={48} />
                        <h2>Payment verified</h2>
                        <p>Your {plan} plan is active. Redirecting to the dashboard.</p>
                    </div>
                ) : status === "verifying" ? (
                    <div className="paymentState">
                        <Loader2 className="spin" size={42} />
                        <h2>Verifying payment</h2>
                        <p>Checking Razorpay signature and activating your workspace.</p>
                    </div>
                ) : (
                    <>
                        <div className="paymentHeader">
                            <span>Razorpay secure checkout</span>
                            <h2>Upgrade to {plan}</h2>
                            <p>Pay in INR using UPI, Google Pay, PhonePe, Paytm, cards, or net banking.</p>
                        </div>

                        <div className="paymentAmount">
                            <span>SparkGPT {plan}</span>
                            <strong>₹{details.amount}<small>/month</small></strong>
                        </div>

                        <div className="paymentMethods">
                            <span><Smartphone size={16} /> UPI apps</span>
                            <span><CreditCard size={16} /> Debit/Credit card</span>
                            <span><Landmark size={16} /> Net banking</span>
                        </div>

                        <ul className="paymentFeatures">
                            {details.features.map((feature) => <li key={feature}><CheckCircle2 size={15} /> {feature}</li>)}
                        </ul>

                        <div className="merchantBox">
                            <span>Payment receiver</span>
                            <strong>{paymentConfig.merchantUpi || "Configured in backend"}</strong>
                        </div>

                        {error && <div className="paymentError">{error}</div>}

                        <button className="paymentPrimary" onClick={startCheckout} disabled={loading || !paymentConfig.razorpayConfigured}>
                            {loading ? <Loader2 className="spin" size={17} /> : null}
                            {loading ? "Opening checkout..." : paymentConfig.razorpayConfigured ? "Continue to Razorpay" : "Payment gateway not configured"}
                        </button>
                    </>
                )}
            </section>
        </div>
    );
}

export default PaymentModal;
