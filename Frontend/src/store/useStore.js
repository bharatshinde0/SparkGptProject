import { create } from "zustand";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api";
const apiFetch = (url, options = {}) => fetch(url, { credentials: "include", ...options });
let activeChatAbortController = null;
let activeTypingInterval = null;

const readJson = async (response) => {
    try {
        return await response.json();
    } catch {
        return {};
    }
};

const resetAuthenticatedState = (set) => {
    set({
        user: null,
        authLoading: false,
        activeTab: "chat",
        allChats: [],
        currentChatId: null,
        messages: [],
        libraryPrompts: [],
        libraryNotes: [],
        libraryDocs: [],
        searchQuery: "",
        searchResults: { chats: [], prompts: [], notes: [], documents: [] },
    });
};

const clearTypingInterval = () => {
    if (activeTypingInterval) {
        clearInterval(activeTypingInterval);
        activeTypingInterval = null;
    }
};

const useStore = create((set, get) => ({
    // Auth State
    user: null,
    authLoading: true,
    activeTab: "chat", // 'chat', 'library', 'dashboard', 'settings'
    theme: localStorage.getItem("sparkgpt-theme") || "light",

    // Workspace Chat State
    prompt: "",
    allChats: [],
    currentChatId: null,
    messages: [],
    chatLoading: false,
    shouldAnimateLastResponse: false,
    animatedAssistantText: "",

    // Library State
    libraryPrompts: [],
    libraryNotes: [],
    libraryDocs: [],
    libraryLoading: false,

    // Global Search State
    searchQuery: "",
    searchResults: {
        chats: [],
        prompts: [],
        notes: [],
        documents: []
    },
    searchLoading: false,

    // Payment State
    checkoutPlan: null, // 'Medium' or 'Pro'

    // ACTIONS

    // Fetch active session user profile
    fetchUser: async () => {
        set({ authLoading: true });
        try {
            const res = await apiFetch(`${API_BASE}/auth/me`, {
                headers: { "Content-Type": "application/json" },
            });
            const data = await readJson(res);
            if (res.ok && data.success && data.authenticated && data.user) {
                set({ user: data.user });
            } else {
                resetAuthenticatedState(set);
            }
        } catch (err) {
            console.error("Auth verify failed:", err);
            resetAuthenticatedState(set);
        } finally {
            set({ authLoading: false });
        }
    },

    setUser: (user) => set({ user }),
    setPrompt: (prompt) => set({ prompt }),

    logout: async () => {
        try {
            await apiFetch(`${API_BASE}/auth/logout`, { method: "POST" });
        } catch (err) {
            console.error("Logout request failed:", err);
        }
        set({
            user: null,
            activeTab: "chat",
            allChats: [],
            currentChatId: null,
            messages: [],
            libraryPrompts: [],
            libraryNotes: [],
            libraryDocs: [],
        });
    },

    // Fetch conversation thread activities
    fetchChats: async () => {
        if (!get().user) return;

        try {
            const res = await apiFetch(`${API_BASE}/chat`);
            const data = await readJson(res);
            if (res.status === 401) {
                resetAuthenticatedState(set);
                return;
            }
            if (data.success) {
                set({ allChats: data.data });
            }
        } catch (err) {
            console.error("Fetch chats failed:", err);
        }
    },

    // Load single thread contents
    loadChat: async (chatId) => {
        if (!chatId) return;
        if (get().chatLoading) {
            set({ activeTab: "chat" });
            return;
        }
        clearTypingInterval();
        set({ chatLoading: true });
        try {
            const res = await apiFetch(`${API_BASE}/chat/${chatId}`);
            const data = await readJson(res);
            if (res.status === 401) {
                resetAuthenticatedState(set);
                return;
            }
            if (data.success) {
                set({
                    currentChatId: chatId,
                    messages: data.data.messages,
                    activeTab: "chat",
                    shouldAnimateLastResponse: false,
                    animatedAssistantText: "",
                });
            }
        } catch (err) {
            console.error("Load chat messages failed:", err);
        } finally {
            set({ chatLoading: false });
        }
    },

    // Create a new blank thread session
    startNewChat: () => {
        if (get().chatLoading) {
            set({ activeTab: "chat" });
            return;
        }
        clearTypingInterval();
        set({
            currentChatId: null,
            messages: [],
            activeTab: "chat",
            shouldAnimateLastResponse: false,
            animatedAssistantText: "",
        });
    },

    // Delete thread
    deleteChat: async (chatId) => {
        try {
            const res = await apiFetch(`${API_BASE}/chat/${chatId}`, { method: "DELETE" });
            const data = await readJson(res);
            if (res.status === 401) {
                resetAuthenticatedState(set);
                return;
            }
            if (data.success) {
                set((state) => ({
                    allChats: state.allChats.filter(c => c._id !== chatId),
                    currentChatId: state.currentChatId === chatId ? null : state.currentChatId,
                    messages: state.currentChatId === chatId ? [] : state.messages,
                    shouldAnimateLastResponse: state.currentChatId === chatId ? false : state.shouldAnimateLastResponse,
                    animatedAssistantText: state.currentChatId === chatId ? "" : state.animatedAssistantText,
                }));
                get().fetchChats();
            }
        } catch (err) {
            console.error("Delete thread failed:", err);
        }
    },

    // Rename thread
    renameChat: async (chatId, title) => {
        try {
            const res = await apiFetch(`${API_BASE}/chat/${chatId}/rename`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ title })
            });
            const data = await readJson(res);
            if (res.status === 401) {
                resetAuthenticatedState(set);
                return;
            }
            if (data.success) {
                set((state) => ({
                    allChats: state.allChats.map(c => c._id === chatId ? { ...c, title } : c)
                }));
            }
        } catch (err) {
            console.error("Rename thread failed:", err);
        }
    },

    // Toggle Pin thread
    togglePin: async (chatId) => {
        try {
            const res = await apiFetch(`${API_BASE}/chat/${chatId}/pin`, { method: "PUT" });
            const data = await readJson(res);
            if (res.status === 401) {
                resetAuthenticatedState(set);
                return;
            }
            if (data.success) {
                set((state) => ({
                    allChats: state.allChats.map(c => c._id === chatId ? { ...c, pinned: data.data.pinned } : c)
                }));
            }
        } catch (err) {
            console.error("Toggle pin failed:", err);
        }
    },

    // Toggle Favorite thread
    toggleFavorite: async (chatId) => {
        try {
            const res = await apiFetch(`${API_BASE}/chat/${chatId}/favorite`, { method: "PUT" });
            const data = await readJson(res);
            if (res.status === 401) {
                resetAuthenticatedState(set);
                return;
            }
            if (data.success) {
                set((state) => ({
                    allChats: state.allChats.map(c => c._id === chatId ? { ...c, favorite: data.data.favorite } : c)
                }));
            }
        } catch (err) {
            console.error("Toggle favorite failed:", err);
        }
    },

    // Send instruction prompt to AI engine
    sendMessage: async (text, category) => {
        if (!text.trim()) return null;

        const currentId = get().currentChatId;
        activeChatAbortController?.abort();
        activeChatAbortController = new AbortController();

        // Prepend user message in state locally
        set((state) => ({
            messages: [
                ...state.messages,
                { role: "user", content: text, timestamp: new Date() },
                { role: "assistant", content: "loading", timestamp: new Date() }
            ],
            chatLoading: true,
            shouldAnimateLastResponse: false,
            animatedAssistantText: "",
        }));

        try {
            const res = await apiFetch(`${API_BASE}/chat/message`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    chatId: currentId,
                    message: text,
                    category
                }),
                signal: activeChatAbortController.signal,
            });

            const data = await readJson(res);

            if (!res.ok) {
                // Remove loading spinner
                set((state) => ({ messages: state.messages.slice(0, -1) }));
                if (res.status === 401) {
                    resetAuthenticatedState(set);
                    return { error: "Session expired. Please sign in again." };
                }
                if (res.status === 403 && data.limitExceeded) {
                    return { error: data.message, limitExceeded: true };
                }
                throw new Error(data.message || "Failed to complete prompt query");
            }

            // Success, replace loading entry with real response
            set((state) => {
                const copy = [...state.messages];
                copy[copy.length - 1] = {
                    role: "assistant",
                    content: data.reply,
                    timestamp: new Date()
                };
                return {
                    messages: copy,
                    currentChatId: data.chatId,
                    shouldAnimateLastResponse: false,
                    animatedAssistantText: "",
                };
            });
            get().startAssistantAnimation(data.reply);

            // Update local user's counter stats
            if (data.chatsUsed !== undefined) {
                set((state) => ({
                    user: state.user ? { ...state.user, chatsUsed: data.chatsUsed } : null
                }));
            }

            // Refresh recent sidebar list
            get().fetchChats();
            return { success: true };
        } catch (err) {
            if (err.name === "AbortError") {
                set((state) => ({
                    messages: state.messages.filter((message) => message.content !== "loading"),
                    chatLoading: false,
                    shouldAnimateLastResponse: false,
                    animatedAssistantText: "",
                }));
                return { stopped: true };
            }
            console.error("Post prompt message failed:", err);
            set((state) => {
                const copy = [...state.messages];
                copy[copy.length - 1] = {
                    role: "assistant",
                    content: "Operational failure on active nodes. Retry connection parameters.",
                    timestamp: new Date()
                };
                return { messages: copy, shouldAnimateLastResponse: false, animatedAssistantText: "" };
            });
            return { error: err.message };
        } finally {
            activeChatAbortController = null;
            set({ chatLoading: false });
        }
    },

    stopGeneration: () => {
        activeChatAbortController?.abort();
        activeChatAbortController = null;
        clearTypingInterval();
        set((state) => ({
            messages: state.messages.filter((message) => message.content !== "loading"),
            chatLoading: false,
            shouldAnimateLastResponse: false,
            animatedAssistantText: "",
        }));
    },

    startAssistantAnimation: (content) => {
        clearTypingInterval();
        const words = String(content || "").split(" ");
        if (words.length === 0) return;
        let idx = 0;
        set({ shouldAnimateLastResponse: true, animatedAssistantText: "" });

        activeTypingInterval = setInterval(() => {
            idx += 1;
            set({ animatedAssistantText: words.slice(0, idx).join(" ") });

            if (idx >= words.length) {
                clearTypingInterval();
                set({ shouldAnimateLastResponse: false, animatedAssistantText: "" });
            }
        }, 12);
    },

    // Fetch Archives Library items
    fetchLibrary: async () => {
        set({ libraryLoading: true });
        try {
            const res = await apiFetch(`${API_BASE}/library`);
            const data = await readJson(res);
            if (res.status === 401) {
                resetAuthenticatedState(set);
                return;
            }
            if (data.success) {
                set({
                    libraryPrompts: data.data.savedPrompts || [],
                    libraryNotes: data.data.notes || [],
                    libraryDocs: data.data.documents || []
                });
            }
        } catch (err) {
            console.error("Fetch library database failed:", err);
        } finally {
            set({ libraryLoading: false });
        }
    },

    // Save prompt helper
    savePrompt: async (title, content, tags) => {
        try {
            const res = await apiFetch(`${API_BASE}/library/prompt`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ title, content, tags })
            });
            const data = await readJson(res);
            if (res.status === 401) {
                resetAuthenticatedState(set);
                return;
            }
            if (data.success) {
                set({ libraryPrompts: data.data });
            }
        } catch (err) {
            console.error("Save prompt template failed:", err);
        }
    },

    // Delete prompt helper
    deletePrompt: async (promptId) => {
        try {
            const res = await apiFetch(`${API_BASE}/library/prompt/${promptId}`, { method: "DELETE" });
            const data = await readJson(res);
            if (res.status === 401) {
                resetAuthenticatedState(set);
                return;
            }
            if (data.success) {
                set({ libraryPrompts: data.data });
            }
        } catch (err) {
            console.error("Delete prompt failed:", err);
        }
    },

    updatePrompt: async (promptId, title, content, tags) => {
        try {
            const res = await apiFetch(`${API_BASE}/library/prompt/${promptId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ title, content, tags })
            });
            const data = await readJson(res);
            if (res.status === 401) {
                resetAuthenticatedState(set);
                return;
            }
            if (data.success) {
                set({ libraryPrompts: data.data });
            }
        } catch (err) {
            console.error("Update prompt failed:", err);
        }
    },

    // Save note helper
    saveNote: async (noteId, title, content) => {
        try {
            const res = await apiFetch(`${API_BASE}/library/note`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ noteId, title, content })
            });
            const data = await readJson(res);
            if (res.status === 401) {
                resetAuthenticatedState(set);
                return;
            }
            if (data.success) {
                set({ libraryNotes: data.data });
            }
        } catch (err) {
            console.error("Save note scratchpad failed:", err);
        }
    },

    // Delete note helper
    deleteNote: async (noteId) => {
        try {
            const res = await apiFetch(`${API_BASE}/library/note/${noteId}`, { method: "DELETE" });
            const data = await readJson(res);
            if (res.status === 401) {
                resetAuthenticatedState(set);
                return;
            }
            if (data.success) {
                set({ libraryNotes: data.data });
            }
        } catch (err) {
            console.error("Delete note failed:", err);
        }
    },

    // Upload document helper
    uploadDocument: async (title, content, size) => {
        try {
            const res = await apiFetch(`${API_BASE}/library/document`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ title, content, size })
            });
            const data = await readJson(res);
            if (res.status === 401) {
                resetAuthenticatedState(set);
                return;
            }
            if (data.success) {
                set({ libraryDocs: data.data });
            }
        } catch (err) {
            console.error("Upload document failed:", err);
        }
    },

    // Delete document helper
    deleteDocument: async (docId) => {
        try {
            const res = await apiFetch(`${API_BASE}/library/document/${docId}`, { method: "DELETE" });
            const data = await readJson(res);
            if (res.status === 401) {
                resetAuthenticatedState(set);
                return;
            }
            if (data.success) {
                set({ libraryDocs: data.data });
            }
        } catch (err) {
            console.error("Delete document failed:", err);
        }
    },

    updateDocument: async (docId, title, content, size) => {
        try {
            const res = await apiFetch(`${API_BASE}/library/document/${docId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ title, content, size })
            });
            const data = await readJson(res);
            if (res.status === 401) {
                resetAuthenticatedState(set);
                return;
            }
            if (data.success) {
                set({ libraryDocs: data.data });
            }
        } catch (err) {
            console.error("Update document failed:", err);
        }
    },

    // Execute Global text matching Search
    executeGlobalSearch: async (query) => {
        if (!query.trim()) {
            set({
                searchQuery: "",
                searchResults: { chats: [], prompts: [], notes: [], documents: [] }
            });
            return;
        }

        set({ searchQuery: query, searchLoading: true });
        try {
            const res = await apiFetch(`${API_BASE}/search?query=${encodeURIComponent(query)}`);
            const data = await readJson(res);
            if (res.status === 401) {
                resetAuthenticatedState(set);
                return;
            }
            if (data.success) {
                set({ searchResults: data.results });
            }
        } catch (err) {
            console.error("Global search failed:", err);
        } finally {
            set({ searchLoading: false });
        }
    },

    setActiveTab: (tab) => set({ activeTab: tab }),
    setCheckoutPlan: (plan) => set({ checkoutPlan: plan }),
    setShouldAnimateLastResponse: (value) => set({ shouldAnimateLastResponse: value }),
    setTheme: (theme) => {
        localStorage.setItem("sparkgpt-theme", theme);
        set({ theme });
    },
}));

export default useStore;
