/* eslint-disable react-refresh/only-export-components */
import { createContext, useState } from "react";
import { v1 as uuidv1 } from "uuid";

// Create Context
export const MyContext = createContext();

function MyContextProvider({ children }) {
    // Sidebar threads
    const [allThreads, setAllThreads] = useState([]);

    // Current active thread id
    const [currThreadId, setCurrThreadId] = useState(uuidv1());

    // New chat state
    const [newChat, setNewChat] = useState(true);

    // Input prompt
    const [prompt, setPrompt] = useState("");

    // Current reply
    const [reply, setReply] = useState(null);

    // Previous chats/messages
    const [prevChats, setPrevChats] = useState([]);

    return (
        <MyContext.Provider
            value={{
                allThreads,
                setAllThreads,

                currThreadId,
                setCurrThreadId,

                newChat,
                setNewChat,

                prompt,
                setPrompt,

                reply,
                setReply,

                prevChats,
                setPrevChats,
            }}
        >
            {children}
        </MyContext.Provider>
    );
}

export default MyContextProvider;
