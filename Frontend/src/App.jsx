import { useEffect } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import './App.css';
import Sidebar from './Sidebar.jsx';
import ChatWindow from './ChatWindow.jsx';
import AuthView from './components/AuthView.jsx';
import DashboardView from './components/DashboardView.jsx';
import LibraryView from './components/LibraryView.jsx';
import SettingsView from './components/SettingsView.jsx';
import PaymentModal from './components/PaymentModal.jsx';
import useStore from './store/useStore.js';

function App() {
  const {
    user,
    authLoading,
    activeTab,
    checkoutPlan,
    theme,
    fetchUser,
    setUser,
    setCheckoutPlan,
    setActiveTab
  } = useStore();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  
  useEffect(() => {
    const handleURLRedirects = async () => {
      const params = new URLSearchParams(window.location.search);
      const payId = params.get("razorpay_payment_id");
      const orderId = params.get("razorpay_order_id");
      const sig = params.get("razorpay_signature");
      const planType = params.get("plan");

      if (payId && orderId && sig && planType) {
        try {
          const apiBase = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api";
          const res = await fetch(`${apiBase}/payment/verify`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              razorpay_order_id: orderId,
              razorpay_payment_id: payId,
              razorpay_signature: sig,
              plan: planType
            })
          });
          const data = await res.json();
          if (data.success) {
            alert(`Subscription upgrade succeeded! Active plan: ${planType}`);
            setUser(data.user);
            setActiveTab("dashboard");
            
            window.history.replaceState({}, document.title, window.location.pathname);
          } else {
            alert(`Verification failed: ${data.message}`);
          }
        } catch (error) {
          console.error("Redirect verification check failed:", error);
        }
      }
    };

    if (user) {
      handleURLRedirects();
    }
  }, [user]);

  
  useEffect(() => {
    fetchUser();
  }, []);

  if (authLoading) {
    return (
      <div className="sparkGlobalLoader">
        <Sparkles className="loaderIcon" size={38} />
        <Loader2 className="loaderSpinner" size={18} />
        <span>Loading workspace modules...</span>
      </div>
    );
  }

  if (!user) {
    return <AuthView />;
  }

  return (
    <div className='App'>
      <Sidebar />
      
      <main className="mainWorkspace">
        {activeTab === "chat" && <ChatWindow />}
        {activeTab === "library" && <LibraryView />}
        {activeTab === "dashboard" && <DashboardView />}
        {activeTab === "settings" && <SettingsView />}
      </main>

      {/* Payment checkout modal */}
      {checkoutPlan && (
        <PaymentModal 
          plan={checkoutPlan} 
          onClose={() => setCheckoutPlan(null)} 
        />
      )}
    </div>
  );
}

export default App;
