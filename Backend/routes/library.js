import express from "express";
import {
    getLibrary,
    savePrompt,
    updatePrompt,
    deletePrompt,
    saveNote,
    deleteNote,
    uploadDocument,
    updateDocument,
    deleteDocument,
} from "../controllers/libraryController.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();

router.get("/", protect, getLibrary);
router.post("/prompt", protect, savePrompt);
router.put("/prompt/:promptId", protect, updatePrompt);
router.delete("/prompt/:promptId", protect, deletePrompt);
router.post("/note", protect, saveNote);
router.delete("/note/:noteId", protect, deleteNote);
router.post("/document", protect, uploadDocument);
router.put("/document/:docId", protect, updateDocument);
router.delete("/document/:docId", protect, deleteDocument);

export default router;
