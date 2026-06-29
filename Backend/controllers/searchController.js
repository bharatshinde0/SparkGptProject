import Chat from "../models/Chat.js";
import Library from "../models/Library.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/* =========================================================
   GLOBAL CONTEXT SEARCH
   ========================================================= */
export const globalSearch = async (req, res) => {
    const { query } = req.query;

    if (!query) {
        return res.status(400).json({ success: false, message: "Query string is required" });
    }

    const normalizedQuery = String(query).trim().slice(0, 120);
    const regexQuery = new RegExp(escapeRegex(normalizedQuery), "i");

    try {
        const userId = req.user._id;

        // 1. Search chats
        const chats = await Chat.find({
            userId,
            $or: [
                { title: regexQuery },
                { "messages.content": regexQuery }
            ]
        }).select("title messages category pinned favorite updatedAt");

        // 2. Search library items
        const library = await Library.findOne({ userId });
        
        let matchedPrompts = [];
        let matchedNotes = [];
        let matchedDocs = [];

        if (library) {
            matchedPrompts = library.savedPrompts.filter(
                (p) => regexQuery.test(p.title) || regexQuery.test(p.content)
            );
            matchedNotes = library.notes.filter(
                (n) => regexQuery.test(n.title) || regexQuery.test(n.content)
            );
            matchedDocs = library.documents.filter(
                (d) => regexQuery.test(d.title) || regexQuery.test(d.content)
            );
        }

        return res.status(200).json({
            success: true,
            results: {
                chats: chats.map(c => ({
                    _id: c._id,
                    type: "chat",
                    title: c.title,
                    category: c.category,
                    pinned: c.pinned,
                    favorite: c.favorite,
                    messageCount: c.messages?.length || 0,
                    updatedAt: c.updatedAt
                })),
                prompts: matchedPrompts.map(p => ({
                    _id: p._id,
                    type: "prompt",
                    title: p.title,
                    content: p.content,
                    tags: p.tags,
                })),
                notes: matchedNotes.map(n => ({
                    _id: n._id,
                    type: "note",
                    title: n.title,
                    content: n.content,
                    updatedAt: n.updatedAt
                })),
                documents: matchedDocs.map(d => ({
                    _id: d._id,
                    type: "document",
                    title: d.title,
                    size: d.size,
                    createdAt: d.createdAt
                }))
            }
        });
    } catch (error) {
        console.error("Search controller error:", error);
        return res.status(500).json({ success: false, message: error.message });
    }
};
