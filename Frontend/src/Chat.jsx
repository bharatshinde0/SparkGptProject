import { useEffect, useMemo, useRef, useState } from "react";
import useStore from "./store/useStore.js";
import { ScaleLoader } from "react-spinners";
import ReactMarkdown from "react-markdown";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark, oneLight } from "react-syntax-highlighter/dist/esm/styles/prism";
import { Bookmark, Check, Clipboard, Code2, Copy, Download, FileArchive, FileCode2, FileJson, FileText, Image as ImageIcon, Maximize2, Minimize2, RefreshCcw, Share2, Video } from "lucide-react";
import "./Chat.css";

const assetGroups = {
    image: ["png", "jpg", "jpeg", "gif", "webp", "svg", "avif"],
    video: ["mp4", "webm", "ogg", "mov", "m4v"],
    pdf: ["pdf"],
    document: ["doc", "docx", "txt", "md", "markdown", "csv"],
    json: ["json"],
    archive: ["zip", "rar", "7z", "tar", "gz"],
};

const getExtension = (href = "") => {
    try {
        const url = new URL(href, window.location.origin);
        const pathname = url.pathname.toLowerCase();
        return pathname.split(".").pop() || "";
    } catch {
        return String(href).split("?")[0].split("#")[0].split(".").pop()?.toLowerCase() || "";
    }
};

const getAssetKind = (href = "") => {
    const ext = getExtension(href);
    return Object.entries(assetGroups).find(([, extensions]) => extensions.includes(ext))?.[0] || null;
};

const getFileName = (href = "", fallback = "Download file") => {
    try {
        const url = new URL(href, window.location.origin);
        const name = decodeURIComponent(url.pathname.split("/").filter(Boolean).pop() || "");
        return name || fallback;
    } catch {
        return String(href).split("/").pop()?.split("?")[0] || fallback;
    }
};

const detectLanguage = (code = "") => {
    if (/^\s*[{[]/.test(code)) return "json";
    if (/<\/?[a-z][\s\S]*>/i.test(code)) return "markup";
    if (/\b(import|export|const|let|function|=>)\b/.test(code)) return "javascript";
    if (/\b(def|class|import\s+\w+|print\()\b/.test(code)) return "python";
    if (/\b(SELECT|INSERT|UPDATE|DELETE|FROM|WHERE)\b/i.test(code)) return "sql";
    return "text";
};

function RichAssetCard({ href, children }) {
    const kind = getAssetKind(href);
    const fileName = getFileName(href, typeof children === "string" ? children : "Workspace asset");

    if (!kind) {
        return <a href={href} target="_blank" rel="noreferrer">{children}</a>;
    }

    if (kind === "image") {
        return (
            <figure className="richAssetCard imageAssetCard">
                <img src={href} alt={fileName} loading="lazy" />
                <figcaption>
                    <ImageIcon size={15} />
                    <span>{fileName}</span>
                    <a href={href} target="_blank" rel="noreferrer">Preview</a>
                </figcaption>
            </figure>
        );
    }

    if (kind === "video") {
        return (
            <div className="richAssetCard videoAssetCard">
                <video src={href} controls preload="metadata" />
                <div className="assetMetaLine">
                    <Video size={16} />
                    <span>{fileName}</span>
                    <a href={href} target="_blank" rel="noreferrer">Open</a>
                </div>
            </div>
        );
    }

    const Icon = kind === "pdf"
        ? FileText
        : kind === "json"
            ? FileJson
            : kind === "archive"
                ? FileArchive
                : FileCode2;

    return (
        <a className={`richAssetCard fileAssetCard ${kind}`} href={href} target="_blank" rel="noreferrer" download>
            <span className="fileAssetIcon"><Icon size={20} /></span>
            <span>
                <strong>{fileName}</strong>
                <small>{kind === "pdf" ? "PDF preview and download" : `${getExtension(href).toUpperCase()} file`}</small>
            </span>
            <Download size={17} />
        </a>
    );
}

function CodeBlock({ code, language, theme, onCopy }) {
    const [expanded, setExpanded] = useState(code.length < 900);
    const [copied, setCopied] = useState(false);
    const finalLanguage = language || detectLanguage(code);

    const downloadCode = () => {
        const blob = new Blob([code], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `sparkgpt-${finalLanguage || "code"}.txt`;
        anchor.click();
        URL.revokeObjectURL(url);
    };

    const copyCode = async () => {
        await onCopy(code);
        setCopied(true);
        setTimeout(() => setCopied(false), 1400);
    };

    return (
        <div className={`workspaceCodeBox ${expanded ? "expanded" : "collapsed"}`}>
            <div className="codeBoxHeader">
                <span><Code2 size={13} /> {finalLanguage}</span>
                <div className="codeTools">
                    <button className="codeCopyBtn" onClick={() => setExpanded((value) => !value)}>
                        {expanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                        {expanded ? "Collapse" : "Expand"}
                    </button>
                    <button className="codeCopyBtn" onClick={downloadCode}>
                        <Download size={13} /> Download
                    </button>
                    <button className={`codeCopyBtn ${copied ? "success" : ""}`} onClick={copyCode}>
                        {copied ? <Check size={13} /> : <Copy size={13} />}
                        {copied ? "Copied" : "Copy"}
                    </button>
                </div>
            </div>
            <SyntaxHighlighter
                style={theme === "dark" ? oneDark : oneLight}
                language={finalLanguage}
                PreTag="div"
                showLineNumbers
                wrapLongLines
                customStyle={{ margin: 0, background: "transparent" }}
            >
                {code}
            </SyntaxHighlighter>
        </div>
    );
}

function Chat({ setCategory }) {
    const {
        messages,
        user,
        setPrompt,
        savePrompt,
        theme,
        shouldAnimateLastResponse,
        animatedAssistantText,
        sendMessage,
    } = useStore();
    const [actionFeedback, setActionFeedback] = useState({});
    const bottomRef = useRef(null);
    const markdownComponents = useMemo(() => ({
        a({ href, children }) {
            return <RichAssetCard href={href}>{children}</RichAssetCard>;
        },
        img({ src, alt }) {
            return <RichAssetCard href={src}>{alt || "Generated image"}</RichAssetCard>;
        },
        code({ inline, className, children, ...props }) {
            const match = /language-(\w+)/.exec(className || "");
            const codeString = String(children).replace(/\n$/, "");

            return !inline ? (
                <CodeBlock code={codeString} language={match?.[1]} theme={theme} onCopy={handleCopy} />
            ) : (
                <code className="inlineSnippetCode" {...props}>
                    {children}
                </code>
            );
        }
    }), [theme]);

    const lastAssistantIndex = messages
        .map((m) => m.role)
        .lastIndexOf("assistant");

    // Auto scroll bottom
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, animatedAssistantText]);

    const markAction = (key, label = "done") => {
        setActionFeedback((state) => ({ ...state, [key]: label }));
        setTimeout(() => {
            setActionFeedback((state) => {
                const copy = { ...state };
                delete copy[key];
                return copy;
            });
        }, 1400);
    };

    const handleCopy = async (content, key) => {
        await navigator.clipboard.writeText(content);
        if (key) markAction(key, "copied");
    };

    const handleShare = async (content, key) => {
        if (navigator.share) {
            await navigator.share({ title: "SparkGPT workspace output", text: content });
        } else {
            await navigator.clipboard.writeText(content);
        }
        markAction(key, "shared");
    };

    const handleBookmark = async (content, key) => {
        await savePrompt("Saved SparkGPT output", content, ["assistant-output"]);
        markAction(key, "saved");
    };

    const handleRegenerate = (assistantIndex) => {
        const previousUser = [...messages]
            .slice(0, assistantIndex)
            .reverse()
            .find((message) => message.role === "user");
        if (previousUser) {
            sendMessage(previousUser.content);
        }
    };

    const promptSuggestions = [
        { 
            title: "Debug SQL Database Indexing", 
            prompt: "Explain how to audit database tables and construct secondary indexes to solve slow database querying.", 
            cat: "Coding" 
        },
        { 
            title: "Plan Product System Architecture", 
            prompt: "Draft a system design mapping for a scalable real-time collaboration workspace utilizing WebSockets.", 
            cat: "Work" 
        },
        { 
            title: "Refactor API Controllers", 
            prompt: "Provide step-by-step logic to refactor routing middleware structures in Express.js.", 
            cat: "Coding" 
        }
    ];

    return (
        <div className="chatWorkspaceContent">
            {messages.length === 0 ? (
                <div className="welcomeSaaSDashboard animate-fade-in">
                    <div className="welcomeHeaderBlock">
                        <i className="fa-solid fa-wand-magic-sparkles welcomeWizardIcon"></i>
                        <h2>Start a Workspace Thread</h2>
                        <p>Choose a work starter or write your own instruction in the composer.</p>
                    </div>

                    <div className="suggestionsGridLib">
                        {promptSuggestions.map((s, i) => (
                            <div 
                                key={i} 
                                className="suggestionCard"
                                onClick={() => {
                                    setCategory(s.cat);
                                    setPrompt(s.prompt);
                                }}
                            >
                                <div className="cardHeaderMeta">
                                    <span className="cat">{s.cat}</span>
                                    <i className="fa-solid fa-arrow-right"></i>
                                </div>
                                <span className="title">{s.title}</span>
                                <p className="descText">{s.prompt.slice(0, 70)}...</p>
                            </div>
                        ))}
                    </div>
                </div>
            ) : (
                <div className="workspaceDocumentFlow animate-fade-in">
                    {messages.map((chat, idx) => {
                        const isLast = chat.role === "assistant" && idx === lastAssistantIndex;
                        const shouldTypeThisMessage = isLast && shouldAnimateLastResponse;

                        return (
                            <div 
                                key={idx} 
                                className={`workspaceFlowRow ${chat.role === "user" ? "userPromptRow" : "assistantCompletionRow"}`}
                            >
                                <div className="rowHeaderMeta">
                                    <div className="leftSide">
                                        <i className={chat.role === "user" ? "fa-solid fa-terminal promptIcon" : "fa-solid fa-square-poll-vertical completionIcon"}></i>
                                        <span className="roleTitle">{chat.role === "user" ? "PROMPT DIRECTIVE" : "COMPLETED WORKSPACE"}</span>
                                        {chat.role === "assistant" && (
                                            <span className="latencySpeedPill">
                                                {user?.plan === "Pro" ? "Fastest" : user?.plan === "Medium" ? "Priority" : "Standard"}
                                            </span>
                                        )}
                                    </div>
                                    <span className="rowTimestamp">
                                        {chat.timestamp ? new Date(chat.timestamp).toLocaleTimeString() : ""}
                                    </span>
                                </div>

                                <div className="rowBodyContent">
                                    {chat.role === "assistant" && chat.content === "loading" ? (
                                        <div className="coreLoadingIndicator">
                                            <ScaleLoader color="#4F46E5" height={12} width={3} radius={2} />
                                            <span>Preparing response...</span>
                                        </div>
                                    ) : chat.role === "assistant" ? (
                                        <div className="flowMarkdown">
                                            <ReactMarkdown components={markdownComponents}>
                                                {shouldTypeThisMessage ? animatedAssistantText : chat.content}
                                            </ReactMarkdown>
                                            {chat.content !== "loading" && (
                                                <div className="messageActionBar">
                                                    <button onClick={() => handleCopy(chat.content, `copy-${idx}`)}>
                                                        {actionFeedback[`copy-${idx}`] ? <Check size={13} /> : <Clipboard size={13} />}
                                                        {actionFeedback[`copy-${idx}`] ? "Copied" : "Copy"}
                                                    </button>
                                                    <button onClick={() => handleRegenerate(idx)}>
                                                        <RefreshCcw size={13} /> Regenerate
                                                    </button>
                                                    <button onClick={() => handleBookmark(chat.content, `save-${idx}`)}>
                                                        {actionFeedback[`save-${idx}`] ? <Check size={13} /> : <Bookmark size={13} />}
                                                        {actionFeedback[`save-${idx}`] ? "Saved" : "Bookmark"}
                                                    </button>
                                                    <button onClick={() => handleShare(chat.content, `share-${idx}`)}>
                                                        {actionFeedback[`share-${idx}`] ? <Check size={13} /> : <Share2 size={13} />}
                                                        {actionFeedback[`share-${idx}`] ? "Shared" : "Share"}
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="flowPrompt">
                                            <p>{chat.content}</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                    <div ref={bottomRef}></div>
                </div>
            )}
        </div>
    );
}

export default Chat;
