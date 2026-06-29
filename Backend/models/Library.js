import mongoose from "mongoose";

const savedPromptSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    tags: [String],
});

const documentSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    size: { type: String, default: "0 KB" },
    createdAt: { type: Date, default: Date.now },
});

const noteSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true },
    content: { type: String, default: "" },
    updatedAt: { type: Date, default: Date.now },
});

const librarySchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true,
            index: true,
        },
        savedPrompts: [savedPromptSchema],
        documents: [documentSchema],
        notes: [noteSchema],
    },
    {
        timestamps: true,
    }
);

export default mongoose.model("Library", librarySchema);
