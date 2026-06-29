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

const threadSchema = new mongoose.Schema(
    {
        threadId: {
            type: String,
            required: true,
            unique: true,
            index: true,
        },

        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            index: true,
        },

        title: {
            type: String,
            default: "New Thread",
        },

        category: {
            type: String,
            default: "General",
        },

        tags: {
            type: [String],
            default: [],
        },

        messages: [messageSchema],
    },
    {
        timestamps: true, 
    }
);

export default mongoose.model("Thread", threadSchema);