import { useState } from "react";
import { Gauge, SendHorizonal, Square } from "lucide-react";
import useStore from "./store/useStore.js";
import Chat from "./Chat.jsx";
import "./ChatWindow.css";

function ChatWindow() {
    const {
        prompt,
        setPrompt,
        user,
        chatLoading,
        sendMessage,
        stopGeneration,
        setActiveTab,
        setCheckoutPlan
    } = useStore();

    const [category, setCategory] = useState("General");
    const [limitError, setLimitError] = useState("");

    const optimizers = [
        { label: "Optimize query", template: "Optimize and expand the details of the following instruction: " },
        { label: "Make technical code", template: "Generate clean programming codes with explanations for the following task: " },
        { label: "Summarize logically", template: "Briefly explain the structural outline of this: " },
    ];

    const applyOptimizer = (template) => {
        if (!prompt) return;
        setPrompt(`${template}${prompt}`);
    };

    const handleSendPrompt = async () => {
        if (!prompt.trim() || chatLoading) return;
        setLimitError("");

        const result = await sendMessage(prompt, category);
        if (result && result.limitExceeded) {
            setLimitError(result.error);
        } else if (result && result.error) {
            alert(result.error);
        } else if (result && result.stopped) {
            setPrompt("");
        } else {
            setPrompt("");
        }
    };

    return (
        <div className="chatWindowView">
            {/* Header / Navbar */}
            <div className="chatNavbarView glassmorphism">
                <div className="navWorkspaceInfoLeft">
                    <button className="sparkBrandButton" type="button" onClick={() => setActiveTab("chat")} aria-label="Open SparkGPT workspace">
                        <span className="sparkBrandGlyph">S</span>
                        <span className="logoMainTitleText">SparkGPT</span>
                    </button>
                </div>

                <div className="navStatsRight" onClick={() => setActiveTab("dashboard")}>
                    <span className={`modelStatusIcon ${user?.plan.toLowerCase()}`}><Gauge size={14} /></span>
                    <span className="usageTextLabel">
                        {user?.plan === "Free" ? "Free Model" : user?.plan === "Pro" ? "Pro Model" : "Medium Model"}
                    </span>
                </div>
            </div>

            {/* Chat Messages Feed Area */}
            <div className="chatWorkspaceFeed">
                <Chat category={category} setCategory={setCategory} />
            </div>

            {/* Warn Limit notice banner */}
            {limitError && (
                <div className="limitWarnAlertBanner glassmorphism">
                    <div className="alertLeftMeta">
                        <i className="fa-solid fa-circle-exclamation alertWarnIcon"></i>
                        <span>{limitError}</span>
                    </div>
                    <button className="alertUpgradeActionBtn" onClick={() => setCheckoutPlan("Medium")}>
                        Upgrade Access Plan
                    </button>
                </div>
            )}

            {/* Input System */}
            <div className="chatInputCoordinates">
                {/* Optimizer pills */}
                {prompt && (
                    <div className="optimizerPillsList animate-fade-in">
                        {optimizers.map((o) => (
                            <button
                                key={o.label}
                                className="pillBtn"
                                onClick={() => applyOptimizer(o.template)}
                            >
                                <i className="fa-solid fa-wand-magic-sparkles"></i>
                                <span>{o.label}</span>
                            </button>
                        ))}
                    </div>
                )}

                <div className="inputAreaBox glassmorphism">
                    <input 
                        type="text"
                        value={prompt}
                        placeholder="Write a brief, plan, note, or technical request..."
                        onChange={(e) => setPrompt(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                handleSendPrompt();
                            }
                        }}
                        disabled={chatLoading}
                    />

                    <button
                        className={`submitPromptBtn ${chatLoading ? "loading" : ""}`}
                        onClick={chatLoading ? stopGeneration : handleSendPrompt}
                        disabled={!chatLoading && !prompt.trim()}
                        aria-label={chatLoading ? "Stop generation" : "Send message"}
                    >
                        {chatLoading ? (
                            <>
                                <Square size={14} />
                                <span>Stop</span>
                            </>
                        ) : (
                            <SendHorizonal size={17} />
                        )}
                    </button>
                </div>
                <p className="footerIngestDisclaimer">
                    Your workspace content is stored to your account and protected by your plan access.
                </p>
            </div>
        </div>
    );
}

export default ChatWindow;
