import express from "express";
import {
    getChats,
    getChat,
    createChat,
    deleteChat,
    renameChat,
    togglePin,
    toggleFavorite,
    sendMessage,
} from "../controllers/chatController.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();

router.get("/", protect, getChats);
router.get("/:chatId", protect, getChat);
router.post("/", protect, createChat);
router.delete("/:chatId", protect, deleteChat);
router.put("/:chatId/rename", protect, renameChat);
router.put("/:chatId/pin", protect, togglePin);
router.put("/:chatId/favorite", protect, toggleFavorite);
router.post("/message", protect, sendMessage);

export default router;