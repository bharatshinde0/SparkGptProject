import Library from "../models/Library.js";

// Helper to find or create library
const getOrCreateLibrary = async (userId) => {
    let lib = await Library.findOne({ userId });
    if (!lib) {
        lib = await Library.create({ userId, savedPrompts: [], documents: [], notes: [] });
    }
    return lib;
};

/* =========================================================
   GET USER LIBRARY
   ========================================================= */
export const getLibrary = async (req, res) => {
    try {
        const library = await getOrCreateLibrary(req.user._id);
        return res.status(200).json({ success: true, data: library });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   SAVE PROMPT TEMPLATE
   ========================================================= */
export const savePrompt = async (req, res) => {
    const { title, content, tags } = req.body;

    if (!title || !content) {
        return res.status(400).json({ success: false, message: "Title and content are required" });
    }

    try {
        const library = await getOrCreateLibrary(req.user._id);
        library.savedPrompts.push({ title, content, tags: tags || [] });
        await library.save();

        return res.status(201).json({ success: true, data: library.savedPrompts });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   DELETE PROMPT TEMPLATE
   ========================================================= */
export const deletePrompt = async (req, res) => {
    const { promptId } = req.params;

    try {
        const library = await getOrCreateLibrary(req.user._id);
        library.savedPrompts = library.savedPrompts.filter((p) => p._id.toString() !== promptId);
        await library.save();

        return res.status(200).json({ success: true, data: library.savedPrompts });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   UPDATE PROMPT TEMPLATE
   ========================================================= */
export const updatePrompt = async (req, res) => {
    const { promptId } = req.params;
    const { title, content, tags } = req.body;

    if (!title && !content && !tags) {
        return res.status(400).json({ success: false, message: "Provide at least one prompt field to update" });
    }

    try {
        const library = await getOrCreateLibrary(req.user._id);
        const prompt = library.savedPrompts.id(promptId);
        if (!prompt) {
            return res.status(404).json({ success: false, message: "Prompt reference not found" });
        }

        if (title) prompt.title = title;
        if (content) prompt.content = content;
        if (tags) prompt.tags = tags;
        await library.save();

        return res.status(200).json({ success: true, data: library.savedPrompts });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   CREATE OR UPDATE SCRATCHPAD NOTE
   ========================================================= */
export const saveNote = async (req, res) => {
    const { noteId, title, content } = req.body;

    if (!title) {
        return res.status(400).json({ success: false, message: "Title is required to save note" });
    }

    try {
        const library = await getOrCreateLibrary(req.user._id);

        if (noteId) {
            // Update existing note
            const note = library.notes.id(noteId);
            if (note) {
                note.title = title;
                note.content = content || "";
                note.updatedAt = new Date();
            } else {
                return res.status(404).json({ success: false, message: "Note reference not found" });
            }
        } else {
            // Create new note
            library.notes.push({ title, content: content || "", updatedAt: new Date() });
        }

        await library.save();
        return res.status(200).json({ success: true, data: library.notes });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   DELETE SCRATCHPAD NOTE
   ========================================================= */
export const deleteNote = async (req, res) => {
    const { noteId } = req.params;

    try {
        const library = await getOrCreateLibrary(req.user._id);
        library.notes = library.notes.filter((n) => n._id.toString() !== noteId);
        await library.save();

        return res.status(200).json({ success: true, data: library.notes });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   SAVE CUSTOM DOCUMENT TEXT
   ========================================================= */
export const uploadDocument = async (req, res) => {
    const { title, content, size } = req.body;

    if (!title || !content) {
        return res.status(400).json({ success: false, message: "Document title and text are required" });
    }

    try {
        const library = await getOrCreateLibrary(req.user._id);
        library.documents.push({ title, content, size: size || "1.2 KB" });
        await library.save();

        return res.status(201).json({ success: true, data: library.documents });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   DELETE DOCUMENT
   ========================================================= */
export const deleteDocument = async (req, res) => {
    const { docId } = req.params;

    try {
        const library = await getOrCreateLibrary(req.user._id);
        library.documents = library.documents.filter((d) => d._id.toString() !== docId);
        await library.save();

        return res.status(200).json({ success: true, data: library.documents });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

/* =========================================================
   UPDATE DOCUMENT
   ========================================================= */
export const updateDocument = async (req, res) => {
    const { docId } = req.params;
    const { title, content, size } = req.body;

    if (!title && !content && !size) {
        return res.status(400).json({ success: false, message: "Provide at least one document field to update" });
    }

    try {
        const library = await getOrCreateLibrary(req.user._id);
        const document = library.documents.id(docId);
        if (!document) {
            return res.status(404).json({ success: false, message: "Document reference not found" });
        }

        if (title) document.title = title;
        if (content) document.content = content;
        if (size) document.size = size;
        await library.save();

        return res.status(200).json({ success: true, data: library.documents });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};
