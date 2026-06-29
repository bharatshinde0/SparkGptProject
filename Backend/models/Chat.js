import mongoose from "mongoose";

const messageSchema = new mongoose.Schema({
    role: {
        type: String,
        enum: ["user", "assistant"],
        required: true,
    },
    content: {
        type: String,
        required: true,
    },
    timestamp: {
        type: Date,
        default: Date.now,
    },
});

const chatSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        title: {
            type: String,
            default: "Untitled Conversation",
            trim: true,
        },
        category: {
            type: String,
            default: "General",
        },
        pinned: {
            type: Boolean,
            default: false,
        },
        favorite: {
            type: Boolean,
            default: false,
        },
        messages: [messageSchema],
    },
    {
        timestamps: true,
    }
);

chatSchema.index({ userId: 1, pinned: -1, updatedAt: -1 });

export default mongoose.model("Chat", chatSchema);
