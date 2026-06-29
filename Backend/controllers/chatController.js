import Chat from "../models/Chat.js";
import User from "../models/User.js";
import { getPlanLimit } from "../middleware/auth.js";
import getOpenAIResponse from "../utils/openai.js";

// Plan Limits config
export const PLAN_LIMITS = {
    "Free": 200,
    "Medium": 300,
    "Pro": 999999, // infinite ceiling representation
};

/* =========================================================
   GET ALL USER CHATS (TIMELINE HISTORY)
   ========================================================= */
export const getChats = async (req, res) => {
    try {
        const chats = await Chat.find({ userId: req.user._id })
            .select("title category pinned favorite updatedAt createdAt")
            .sort({ pinned: -1, updatedAt: -1 })
            .lean();
        return res.status(200).json({ success: true, count: chats.length, data: chats });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   GET SINGLE CHAT MESSAGES
   ========================================================= */
export const getChat = async (req, res) => {
    const { chatId } = req.params;

    try {
        const chat = await Chat.findOne({ _id: chatId, userId: req.user._id });
        if (!chat) {
            return res.status(404).json({ success: false, message: "Workspace conversation not found" });
        }
        return res.status(200).json({ success: true, data: chat });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   CREATE BLANK CHAT
   ========================================================= */
export const createChat = async (req, res) => {
    const { title, category } = req.body;

    try {
        const chat = await Chat.create({
            userId: req.user._id,
            title: title || "Untitled Conversation",
            category: category || "General",
            messages: [],
        });

        return res.status(201).json({ success: true, data: chat });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   DELETE CHAT THREAD
   ========================================================= */
export const deleteChat = async (req, res) => {
    const { chatId } = req.params;

    try {
        const chat = await Chat.findOneAndDelete({ _id: chatId, userId: req.user._id });
        if (!chat) {
            return res.status(404).json({ success: false, message: "Workspace conversation not found" });
        }
        return res.status(200).json({ success: true, message: "Thread deleted permanently" });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   RENAME CHAT THREAD
   ========================================================= */
export const renameChat = async (req, res) => {
    const { chatId } = req.params;
    const { title } = req.body;

    if (!title) {
        return res.status(400).json({ success: false, message: "Title parameter is required" });
    }

    try {
        const chat = await Chat.findOneAndUpdate(
            { _id: chatId, userId: req.user._id },
            { title },
            { new: true }
        );
        if (!chat) {
            return res.status(404).json({ success: false, message: "Workspace conversation not found" });
        }
        return res.status(200).json({ success: true, data: chat });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   TOGGLE PIN STATUS
   ========================================================= */
export const togglePin = async (req, res) => {
    const { chatId } = req.params;

    try {
        const chat = await Chat.findOne({ _id: chatId, userId: req.user._id });
        if (!chat) {
            return res.status(404).json({ success: false, message: "Workspace conversation not found" });
        }

        chat.pinned = !chat.pinned;
        await chat.save();

        return res.status(200).json({ success: true, data: chat });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   TOGGLE FAVORITE STATUS
   ========================================================= */
export const toggleFavorite = async (req, res) => {
    const { chatId } = req.params;

    try {
        const chat = await Chat.findOne({ _id: chatId, userId: req.user._id });
        if (!chat) {
            return res.status(404).json({ success: false, message: "Workspace conversation not found" });
        }

        chat.favorite = !chat.favorite;
        await chat.save();

        return res.status(200).json({ success: true, data: chat });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   SEND CHAT MESSAGE (VERIFY CAPACITY LIMITS FIRST)
   ========================================================= */
export const sendMessage = async (req, res) => {
    const { chatId, message, category } = req.body;

    if (!message) {
        return res.status(400).json({ success: false, message: "Instruction content is required" });
    }

    try {
        const user = await User.findById(req.user._id);
        const limit = getPlanLimit(user.plan);

        // Check if query limit has been exceeded
        if (user.chatsUsed >= limit) {
            return res.status(403).json({
                success: false,
                limitExceeded: true,
                message: `Upgrade Required: Daily threshold of ${limit} prompts reached for your ${user.plan} plan. Upgrade to access higher capacities.`,
            });
        }

        // Find or create chat
        let chat = null;
        if (chatId) {
            chat = await Chat.findOne({ _id: chatId, userId: user._id });
        }

        if (!chat) {
            chat = await Chat.create({
                userId: user._id,
                title: message.length > 28 ? message.slice(0, 28) + "..." : message,
                category: category || "General",
                messages: [],
            });
        }

        // Save User prompt
        chat.messages.push({ role: "user", content: message });
        await chat.save();

        const abortController = new AbortController();
        req.on("close", () => {
            if (!res.writableEnded) {
                abortController.abort();
            }
        });

        // Query AI response
        const aiResponse = await getOpenAIResponse(message, { signal: abortController.signal });

        // Save AI response
        chat.messages.push({ role: "assistant", content: aiResponse });
        chat.updatedAt = new Date();
        await chat.save();

        // Increment usage count
        user.chatsUsed += 1;
        await user.save();

        return res.status(200).json({
            success: true,
            chatId: chat._id,
            reply: aiResponse,
            chatsUsed: user.chatsUsed,
            chatsLimit: limit,
        });

    } catch (error) {
        if (error.name === "AbortError") {
            return;
        }
        console.error("SendMessage controller error:", error);
        return res.status(500).json({ success: false, message: error.message });
    }
};
