import { useEffect } from "react";
import {
    BarChart3,
    FolderOpen,
    LogOut,
    MessageSquare,
    PanelLeft,
    Pin,
    Plus,
    Settings2,
    Sparkles,
    Star,
    Trash2,
} from "lucide-react";
import useStore from "./store/useStore.js";
import "./Sidebar.css";

function Sidebar() {
    const {
        user,
        activeTab,
        allChats,
        currentChatId,
        setActiveTab,
        logout,
        fetchChats,
        loadChat,
        startNewChat,
        deleteChat,
        togglePin,
        toggleFavorite,
    } = useStore();

    useEffect(() => {
        if (user) {
            fetchChats();
        }
    }, [user]);

    const handleSelectThread = (chatId) => {
        loadChat(chatId);
    };

    return (
        <section className="sidebarContainerView">
            {/* Header branding */}
            <div className="sidebarHeaderBrand" onClick={startNewChat}>
                <div className="logoGroup">
                    <Sparkles className="iconSaaSBolt" size={18} />
                    <span className="logoMainText">Spark<span>GPT</span></span>
                </div>
                <button className="btnNewWorkspace" onClick={startNewChat} title="New workspace thread">
                    <Plus size={15} />
                    <span>New Chat</span>
                </button>
            </div>

            {/* Sidebar navigation tabs */}
            <div className="sidebarNavItems">
                <button 
                    className={`sidebarNavBtn ${activeTab === "chat" ? "active" : ""}`}
                    onClick={() => setActiveTab("chat")}
                >
                    <PanelLeft size={16} />
                    <span>Workspace</span>
                </button>

                <button 
                    className={`sidebarNavBtn ${activeTab === "library" ? "active" : ""}`}
                    onClick={() => setActiveTab("library")}
                >
                    <FolderOpen size={16} />
                    <span>Archives Library</span>
                </button>

                <button 
                    className={`sidebarNavBtn ${activeTab === "dashboard" ? "active" : ""}`}
                    onClick={() => setActiveTab("dashboard")}
                >
                    <BarChart3 size={16} />
                    <span>Analytics</span>
                    {user?.plan !== "Free" && <span className="navPillBadge uppercase">{user?.plan}</span>}
                </button>

                <button 
                    className={`sidebarNavBtn ${activeTab === "settings" ? "active" : ""}`}
                    onClick={() => setActiveTab("settings")}
                >
                    <Settings2 size={16} />
                    <span>Configurations</span>
                </button>
            </div>

            {/* Unified conversation history */}
            <div className="activityListContainer">
                <div className="sectionListGroup flex-1 overflow-hidden">
                    <span className="sectionTitleHeader">History</span>
                    <ul className="threadListUL overflow-y-auto">
                        {allChats.length === 0 ? (
                            <span className="emptyNoticeSidebar">No threads indexed.</span>
                        ) : (
                            allChats.map((chat) => (
                                <li 
                                    key={chat._id} 
                                    className={`threadItemLI ${currentChatId === chat._id && activeTab === "chat" ? "active" : ""}`}
                                    onClick={() => handleSelectThread(chat._id)}
                                >
                                    <MessageSquare className="threadIconLI" size={14} />
                                    <span className="threadText">{chat.title}</span>
                                    {chat.pinned && <Pin className="pinned-color historyStateIcon" size={12} />}
                                    {chat.favorite && <Star className="fav-color historyStateIcon" size={12} />}
                                    <div className="itemActions">
                                        <button className="btnAction" onClick={(e) => { e.stopPropagation(); togglePin(chat._id); }} title={chat.pinned ? "Unpin" : "Pin"}>
                                            <Pin size={13} />
                                        </button>
                                        <button className="btnAction" onClick={(e) => { e.stopPropagation(); toggleFavorite(chat._id); }} title={chat.favorite ? "Unfavorite" : "Favorite"}>
                                            <Star size={13} />
                                        </button>
                                        <button className="btnAction delete" onClick={(e) => { e.stopPropagation(); deleteChat(chat._id); }} title="Delete">
                                            <Trash2 size={13} />
                                        </button>
                                    </div>
                                </li>
                            ))
                        )}
                    </ul>
                </div>
            </div>

            {/* Bottom Profile Details */}
            <div className="sidebarFooterProfile">
                <div className="profileInfoBox">
                    <div className="avatarCircle">
                        {user?.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="profileDetails">
                        <span className="pNameText">{user?.name}</span>
                        <span className="pPlanText">{user?.plan} Account</span>
                    </div>
                    <button className="logoutTriggerBtn" onClick={logout} title="Logout Session">
                        <LogOut size={15} />
                    </button>
                </div>
            </div>
        </section>
    );
}

export default Sidebar;
