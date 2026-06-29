import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Check, Copy, Edit3, Eye, FileText, Play, Share2, Star, Trash2, X } from "lucide-react";
import useStore from "../store/useStore.js";
import "./LibraryView.css";

function LibraryView() {
    const {
        libraryPrompts,
        libraryNotes,
        libraryDocs,
        libraryLoading,
        searchQuery,
        searchResults,
        searchLoading,
        setPrompt,
        setActiveTab,
        fetchLibrary,
        savePrompt,
        updatePrompt,
        deletePrompt,
        saveNote,
        deleteNote,
        uploadDocument,
        updateDocument,
        deleteDocument,
        executeGlobalSearch,
    } = useStore();

    const [activeSection, setActiveSection] = useState("all"); // 'all', 'prompts', 'notes', 'docs'

    // Form inputs
    const [promptTitle, setPromptTitle] = useState("");
    const [promptContent, setPromptContent] = useState("");
    const [promptTags, setPromptTags] = useState("");

    const [noteTitle, setNoteTitle] = useState("");
    const [noteContent, setNoteContent] = useState("");
    const [activeNoteId, setActiveNoteId] = useState(null);

    const [docTitle, setDocTitle] = useState("");
    const [docContent, setDocContent] = useState("");

    // Toggle modals
    const [showPromptForm, setShowPromptForm] = useState(false);
    const [showNoteForm, setShowNoteForm] = useState(false);
    const [showDocForm, setShowDocForm] = useState(false);
    const [viewerItem, setViewerItem] = useState(null);
    const [copiedKey, setCopiedKey] = useState("");

    useEffect(() => {
        fetchLibrary();
    }, []);

    // Handlers
    const handleSavePrompt = async (e) => {
        e.preventDefault();
        const tagsArray = promptTags.split(",").map(t => t.trim()).filter(Boolean);
        await savePrompt(promptTitle, promptContent, tagsArray);
        setPromptTitle("");
        setPromptContent("");
        setPromptTags("");
        setShowPromptForm(false);
    };

    const handleSaveNote = async (e) => {
        e.preventDefault();
        await saveNote(activeNoteId, noteTitle, noteContent);
        setNoteTitle("");
        setNoteContent("");
        setActiveNoteId(null);
        setShowNoteForm(false);
    };

    const handleEditNote = (note) => {
        setActiveNoteId(note._id);
        setNoteTitle(note.title);
        setNoteContent(note.content);
        setShowNoteForm(true);
    };

    const handleCopyItem = async (key, text) => {
        await navigator.clipboard.writeText(text || "");
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(""), 1400);
    };

    const handleShareItem = async (item) => {
        const payload = `${item.title}\n\n${item.content || ""}`;
        if (navigator.share) {
            await navigator.share({ title: item.title, text: payload });
        } else {
            await navigator.clipboard.writeText(payload);
            setCopiedKey(`share-${item._id}`);
            setTimeout(() => setCopiedKey(""), 1400);
        }
    };

    const handleRenamePrompt = async (prompt) => {
        const title = window.prompt("Rename saved prompt", prompt.title);
        if (title && title.trim() && title.trim() !== prompt.title) {
            await updatePrompt(prompt._id, title.trim(), prompt.content, prompt.tags);
        }
    };

    const handleRenameNote = async (note) => {
        const title = window.prompt("Rename note", note.title);
        if (title && title.trim() && title.trim() !== note.title) {
            await saveNote(note._id, title.trim(), note.content);
        }
    };

    const handleRenameDocument = async (doc) => {
        const title = window.prompt("Rename document", doc.title);
        if (title && title.trim() && title.trim() !== doc.title) {
            await updateDocument(doc._id, title.trim(), doc.content, doc.size);
        }
    };

    const handleUsePrompt = (prompt) => {
        setPrompt(prompt.content);
        setActiveTab("chat");
    };

    const handleUploadDoc = async (e) => {
        e.preventDefault();
        const mockSize = `${Math.max(1, Math.round(docContent.length / 100)) / 10} KB`;
        await uploadDocument(docTitle, docContent, mockSize);
        setDocTitle("");
        setDocContent("");
        setShowDocForm(false);
    };

    // Filtered lists depending on activeSection and Search queries
    const isSearching = searchQuery.trim() !== "";
    const listPrompts = isSearching ? searchResults.prompts : libraryPrompts;
    const listNotes = isSearching ? searchResults.notes : libraryNotes;
    const listDocs = isSearching ? searchResults.documents : libraryDocs;

    return (
        <div className="libraryWrapperView animate-fade-in">
            {/* Header / Global Search */}
            <div className="libraryHeaderView">
                <div>
                    <h1 className="libTitleMain">Workspace Archives Library</h1>
                    <p className="libSubtitleMain">Repository of saved prompts, notes scratchpad, and context documents.</p>
                </div>

                <div className="searchBarContainer glassmorphism">
                    <i className="fa-solid fa-magnifying-glass searchIconLib"></i>
                    <input 
                        type="text"
                        placeholder="Search conversations, notes, prompts..."
                        value={searchQuery}
                        onChange={(e) => executeGlobalSearch(e.target.value)}
                    />
                    {searchLoading && <i className="fa-solid fa-spinner fa-spin searchSpinnerLib"></i>}
                </div>
            </div>

            {/* In-App Navigation and Actions */}
            <div className="libActionBar">
                <div className="tabNavLib">
                    <button className={`tabBtnLib ${activeSection === "all" ? "active" : ""}`} onClick={() => setActiveSection("all")}>
                        All Items
                    </button>
                    <button className={`tabBtnLib ${activeSection === "prompts" ? "active" : ""}`} onClick={() => setActiveSection("prompts")}>
                        Saved Prompts
                    </button>
                    <button className={`tabBtnLib ${activeSection === "notes" ? "active" : ""}`} onClick={() => setActiveSection("notes")}>
                        Scratchpad Notes
                    </button>
                    <button className={`tabBtnLib ${activeSection === "docs" ? "active" : ""}`} onClick={() => setActiveSection("docs")}>
                        Documents
                    </button>
                </div>

                <div className="actionsGroupLib">
                    <button className="btnCreateLib" onClick={() => setShowPromptForm(true)}>
                        <i className="fa-solid fa-wand-magic-sparkles"></i>
                        <span>Save Prompt</span>
                    </button>
                    <button className="btnCreateLib" onClick={() => { setActiveNoteId(null); setNoteTitle(""); setNoteContent(""); setShowNoteForm(true); }}>
                        <i className="fa-regular fa-note-sticky"></i>
                        <span>Write Note</span>
                    </button>
                    <button className="btnCreateLib" onClick={() => setShowDocForm(true)}>
                        <i className="fa-solid fa-file-arrow-up"></i>
                        <span>Add Document</span>
                    </button>
                </div>
            </div>

            {/* Modals Form Layouts */}
            {showPromptForm && (
                <div className="libModalOverlay">
                    <form onSubmit={handleSavePrompt} className="libModalCard glassmorphism animate-scale-in">
                        <h3>Save Template Prompt</h3>
                        <div className="mField">
                            <label>Prompt Name</label>
                            <input type="text" placeholder="SQL Optimizer" value={promptTitle} onChange={(e) => setPromptTitle(e.target.value)} required />
                        </div>
                        <div className="mField">
                            <label>Instruction Text</label>
                            <textarea placeholder="Write the reusable instruction..." value={promptContent} onChange={(e) => setPromptContent(e.target.value)} required />
                        </div>
                        <div className="mField">
                            <label>Tags (Comma Separated)</label>
                            <input type="text" placeholder="coding, sql, speed" value={promptTags} onChange={(e) => setPromptTags(e.target.value)} />
                        </div>
                        <div className="mButtons">
                            <button type="submit" className="mConfirmBtn">Save Prompt</button>
                            <button type="button" className="mCancelBtn" onClick={() => setShowPromptForm(false)}>Cancel</button>
                        </div>
                    </form>
                </div>
            )}

            {showNoteForm && (
                <div className="libModalOverlay">
                    <form onSubmit={handleSaveNote} className="libModalCard glassmorphism animate-scale-in">
                        <h3>{activeNoteId ? "Modify Scratchpad Note" : "Write Custom Note"}</h3>
                        <div className="mField">
                            <label>Note Title</label>
                            <input type="text" placeholder="System Refactor Outline" value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} required />
                        </div>
                        <div className="mField">
                            <label>Note Content (Markdown supported)</label>
                            <textarea placeholder="Design criteria parameters..." value={noteContent} onChange={(e) => setNoteContent(e.target.value)} />
                        </div>
                        <div className="mButtons">
                            <button type="submit" className="mConfirmBtn">{activeNoteId ? "Commit Changes" : "Save Note"}</button>
                            <button type="button" className="mCancelBtn" onClick={() => setShowNoteForm(false)}>Cancel</button>
                        </div>
                    </form>
                </div>
            )}

            {showDocForm && (
                <div className="libModalOverlay">
                    <form onSubmit={handleUploadDoc} className="libModalCard glassmorphism animate-scale-in">
                        <h3>Add Document</h3>
                        <div className="mField">
                            <label>File Name</label>
                            <input type="text" placeholder="LaunchBrief.md" value={docTitle} onChange={(e) => setDocTitle(e.target.value)} required />
                        </div>
                        <div className="mField">
                            <label>File Contents / JSON Text</label>
                            <textarea placeholder="Paste JSON objects or text scripts..." value={docContent} onChange={(e) => setDocContent(e.target.value)} required />
                        </div>
                        <div className="mButtons">
                            <button type="submit" className="mConfirmBtn">Save Document</button>
                            <button type="button" className="mCancelBtn" onClick={() => setShowDocForm(false)}>Cancel</button>
                        </div>
                    </form>
                </div>
            )}

            {viewerItem && (
                <div className="libModalOverlay">
                    <article className="libraryReaderCard animate-scale-in">
                        <button className="readerCloseBtn" onClick={() => setViewerItem(null)} aria-label="Close reader">
                            <X size={18} />
                        </button>
                        <div className="readerHeader">
                            <span className={`readerType ${viewerItem.type}`}>{viewerItem.type}</span>
                            <h2>{viewerItem.title}</h2>
                            <p>{viewerItem.meta}</p>
                        </div>
                        <div className="readerBody">
                            <ReactMarkdown>{viewerItem.content || "No content saved for this item."}</ReactMarkdown>
                        </div>
                    </article>
                </div>
            )}

            {/* Display list grids */}
            {libraryLoading ? (
                <div className="libLoadingPlaceholder">
                    <i className="fa-solid fa-spinner fa-spin loadIconLib"></i>
                    <span>Connecting library registers...</span>
                </div>
            ) : (
                <div className="libTimelineGrid">
                    {/* Saved Prompts */}
                    {(activeSection === "all" || activeSection === "prompts") && (
                        <div className="sectionGroupLib">
                            <h3 className="groupHeaderTitle"><i className="fa-solid fa-wand-magic-sparkles"></i> Saved Instruction Prompts ({listPrompts.length})</h3>
                            {listPrompts.length === 0 ? (
                                <p className="noItemsText">No prompts registered.</p>
                            ) : (
                                <div className="cardsGridLib">
                                    {listPrompts.map((p) => (
                                        <div key={p._id} className="libCard glassmorphism">
                                            <div className="cardHeaderLib">
                                                <h4>{p.title}</h4>
                                                <span className="itemTypePill"><Star size={12} /> Prompt</span>
                                            </div>
                                            <p className="cardTextContent">{p.content}</p>
                                            <div className="tagsRowCard">
                                                {p.tags.map((t, i) => <span key={i} className="tagBadgeLib">{t}</span>)}
                                            </div>
                                            <div className="libraryActionRow">
                                                <button onClick={() => setViewerItem({ ...p, type: "prompt", meta: "Saved reusable instruction" })}><Eye size={14} /> Read</button>
                                                <button onClick={() => handleUsePrompt(p)}><Play size={14} /> Use</button>
                                                <button onClick={() => handleCopyItem(`prompt-${p._id}`, p.content)}>
                                                    {copiedKey === `prompt-${p._id}` ? <Check size={14} /> : <Copy size={14} />}
                                                    {copiedKey === `prompt-${p._id}` ? "Copied" : "Copy"}
                                                </button>
                                                <button onClick={() => handleRenamePrompt(p)}><Edit3 size={14} /> Rename</button>
                                                <button onClick={() => handleShareItem(p)}><Share2 size={14} /> Share</button>
                                                <button className="danger" onClick={() => deletePrompt(p._id)}><Trash2 size={14} /> Delete</button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Notes Scratchpad */}
                    {(activeSection === "all" || activeSection === "notes") && (
                        <div className="sectionGroupLib">
                            <h3 className="groupHeaderTitle"><i className="fa-regular fa-note-sticky"></i> Notes Scratchpad ({listNotes.length})</h3>
                            {listNotes.length === 0 ? (
                                <p className="noItemsText">No custom notes recorded.</p>
                            ) : (
                                <div className="cardsGridLib">
                                    {listNotes.map((n) => (
                                        <div key={n._id} className="libCard glassmorphism">
                                            <div className="cardHeaderLib">
                                                <h4>{n.title}</h4>
                                                <span className="itemTypePill"><FileText size={12} /> Note</span>
                                            </div>
                                            <p className="cardTextContent">{n.content || "Empty note draft."}</p>
                                            <span className="cardDateLib">Updated: {new Date(n.updatedAt).toLocaleDateString()}</span>
                                            <div className="libraryActionRow">
                                                <button onClick={() => setViewerItem({ ...n, type: "note", meta: `Updated ${new Date(n.updatedAt).toLocaleDateString()}` })}><Eye size={14} /> Read</button>
                                                <button onClick={() => handleCopyItem(`note-${n._id}`, n.content)}>
                                                    {copiedKey === `note-${n._id}` ? <Check size={14} /> : <Copy size={14} />}
                                                    {copiedKey === `note-${n._id}` ? "Copied" : "Copy"}
                                                </button>
                                                <button onClick={() => handleEditNote(n)}><Edit3 size={14} /> Open</button>
                                                <button onClick={() => handleRenameNote(n)}><Edit3 size={14} /> Rename</button>
                                                <button onClick={() => handleShareItem(n)}><Share2 size={14} /> Share</button>
                                                <button className="danger" onClick={() => deleteNote(n._id)}><Trash2 size={14} /> Delete</button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Documents */}
                    {(activeSection === "all" || activeSection === "docs") && (
                        <div className="sectionGroupLib">
                            <h3 className="groupHeaderTitle"><i className="fa-solid fa-file-arrow-up"></i> Documents ({listDocs.length})</h3>
                            {listDocs.length === 0 ? (
                                <p className="noItemsText">No context files uploaded.</p>
                            ) : (
                                <div className="cardsGridLib">
                                    {listDocs.map((d) => (
                                        <div key={d._id} className="libCard glassmorphism">
                                            <div className="cardHeaderLib">
                                                <h4>{d.title}</h4>
                                                <span className="itemTypePill"><FileText size={12} /> Document</span>
                                            </div>
                                            <p className="cardTextContent">{d.content}</p>
                                            <div className="cardSizeRow">
                                                <span>File Size: {d.size}</span>
                                                <span>Added: {new Date(d.createdAt).toLocaleDateString()}</span>
                                            </div>
                                            <div className="libraryActionRow">
                                                <button onClick={() => setViewerItem({ ...d, type: "document", meta: `${d.size} · Added ${new Date(d.createdAt).toLocaleDateString()}` })}><Eye size={14} /> Read</button>
                                                <button onClick={() => handleCopyItem(`doc-${d._id}`, d.content)}>
                                                    {copiedKey === `doc-${d._id}` ? <Check size={14} /> : <Copy size={14} />}
                                                    {copiedKey === `doc-${d._id}` ? "Copied" : "Copy"}
                                                </button>
                                                <button onClick={() => handleRenameDocument(d)}><Edit3 size={14} /> Rename</button>
                                                <button onClick={() => handleShareItem(d)}><Share2 size={14} /> Share</button>
                                                <button className="danger" onClick={() => deleteDocument(d._id)}><Trash2 size={14} /> Delete</button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export default LibraryView;
