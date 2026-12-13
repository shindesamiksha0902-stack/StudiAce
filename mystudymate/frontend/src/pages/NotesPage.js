import React, { useState, useEffect, useRef } from "react";
import { useApp } from "../AppContext";

const FOLDER_EMOJIS = ["📁", "📚", "🧪", "💻", "📐", "🎨", "🧠", "🌍", "⚖️", "📈"];
const SUBJECT_COLORS = ["#c8f06b", "#6ba3ff", "#ffb347", "#ff6b6b", "#b695ff", "#4de0c5"];

// Helper to turn stored HTML into a short plain-text preview
function previewText(html) {
  if (!html) return "Empty note...";
  const plain = html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return plain ? plain.slice(0, 90) : "Empty note...";
}

export default function NotesPage() {
  const {
    folders,
    addFolder,
    deleteFolder,
    addSubject,
    deleteSubject,
    addNote,
    saveNote,
    deleteNote,
  } = useApp();

  // Current navigation path inside Notes
  const [selectedFolderId, setSelectedFolderId] = useState(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState(null);
  const [selectedNoteId, setSelectedNoteId] = useState(null);

  // Modals for creating a folder or subject
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderEmoji, setNewFolderEmoji] = useState("📚");

  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectColor, setNewSubjectColor] = useState("#c8f06b");

  // Editor local state and auto-save timer
  const [editTitle, setEditTitle] = useState("");
  const [saveStatus, setSaveStatus] = useState("Saved");
  const editorRef = useRef(null);
  const saveTimerRef = useRef(null);

  // Look up live objects from state on every render so updates appear immediately
  const activeFolder = folders.find((f) => f.id === selectedFolderId) || null;
  const activeSubject =
    activeFolder?.subjects.find((s) => s.id === selectedSubjectId) || null;
  const activeNote =
    activeSubject?.notes.find((n) => n.id === selectedNoteId) || null;

  // Determine which of the 4 views to display
  let view = "folders";
  if (activeFolder && activeSubject && activeNote) {
    view = "editor";
  } else if (activeFolder && activeSubject) {
    view = "notes";
  } else if (activeFolder) {
    view = "subjects";
  }

  // Load note title and HTML content only when switching to a different note
  useEffect(() => {
    if (activeNote) {
      setEditTitle(activeNote.title || "");
      setSaveStatus("Saved");
      if (editorRef.current) {
        editorRef.current.innerHTML = activeNote.content || "";
      }
    }
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedNoteId]);

  function flushPendingSave() {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
      if (activeFolder && activeSubject && activeNote) {
        const html = editorRef.current ? editorRef.current.innerHTML : "";
        saveNote(activeFolder.id, activeSubject.id, activeNote.id, editTitle, html);
        setSaveStatus("Saved");
      }
    }
  }

  function triggerAutoSave(nextTitle, nextContent) {
    if (!activeFolder || !activeSubject || !activeNote) return;
    setSaveStatus("Saving...");
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

    saveTimerRef.current = setTimeout(() => {
      saveNote(
        activeFolder.id,
        activeSubject.id,
        activeNote.id,
        nextTitle,
        nextContent
      );
      saveTimerRef.current = null;
      setSaveStatus("Saved");
    }, 800);
  }

  function handleTitleChange(e) {
    const val = e.target.value;
    setEditTitle(val);
    const html = editorRef.current ? editorRef.current.innerHTML : "";
    triggerAutoSave(val, html);
  }

  function handleBodyInput() {
    const html = editorRef.current ? editorRef.current.innerHTML : "";
    triggerAutoSave(editTitle, html);
  }

  function runCommand(cmd) {
    if (editorRef.current) {
      editorRef.current.focus();
      document.execCommand(cmd, false, null);
      handleBodyInput();
    }
  }

  function handleCreateFolder(e) {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    addFolder(newFolderName, newFolderEmoji);
    setNewFolderName("");
    setNewFolderEmoji("📚");
    setShowFolderModal(false);
  }

  function handleCreateSubject(e) {
    e.preventDefault();
    if (!newSubjectName.trim() || !activeFolder) return;
    addSubject(activeFolder.id, newSubjectName, newSubjectColor);
    setNewSubjectName("");
    setNewSubjectColor("#c8f06b");
    setShowSubjectModal(false);
  }

  function handleNewNote() {
    if (!activeFolder || !activeSubject) return;
    const created = addNote(activeFolder.id, activeSubject.id);
    setSelectedNoteId(created.id);
  }

  function handleDeleteFolder(e, folder) {
    e.stopPropagation();
    if (window.confirm(`Delete folder "${folder.name}" and all its subjects/notes?`)) {
      if (selectedFolderId === folder.id) {
        setSelectedFolderId(null);
        setSelectedSubjectId(null);
        setSelectedNoteId(null);
      }
      deleteFolder(folder.id);
    }
  }

  function handleDeleteSubject(e, subject) {
    e.stopPropagation();
    if (!activeFolder) return;
    if (window.confirm(`Delete subject "${subject.name}" and all its notes?`)) {
      if (selectedSubjectId === subject.id) {
        setSelectedSubjectId(null);
        setSelectedNoteId(null);
      }
      deleteSubject(activeFolder.id, subject.id);
    }
  }

  function handleDeleteNote(e, note) {
    e.stopPropagation();
    if (!activeFolder || !activeSubject) return;
    if (window.confirm(`Delete note "${note.title || "Untitled Note"}"?`)) {
      if (selectedNoteId === note.id) {
        setSelectedNoteId(null);
      }
      deleteNote(activeFolder.id, activeSubject.id, note.id);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      {/* Breadcrumb Bar */}
      <div className="section-header" style={{ marginBottom: "4px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => {
              flushPendingSave();
              setSelectedFolderId(null);
              setSelectedSubjectId(null);
              setSelectedNoteId(null);
            }}
          >
            📁 Folders
          </button>
          {activeFolder && (
            <>
              <span className="subtle">/</span>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => {
                  flushPendingSave();
                  setSelectedSubjectId(null);
                  setSelectedNoteId(null);
                }}
              >
                {activeFolder.emoji} {activeFolder.name}
              </button>
            </>
          )}
          {activeSubject && (
            <>
              <span className="subtle">/</span>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => {
                  flushPendingSave();
                  setSelectedNoteId(null);
                }}
              >
                {activeSubject.name}
              </button>
            </>
          )}
          {activeNote && (
            <>
              <span className="subtle">/</span>
              <span style={{ fontSize: "14px", color: "var(--accent)" }}>
                {editTitle || activeNote.title || "Untitled Note"}
              </span>
            </>
          )}
        </div>

        {/* Action Button per View */}
        {view === "folders" && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowFolderModal(true)}
          >
            + New Folder
          </button>
        )}
        {view === "subjects" && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowSubjectModal(true)}
          >
            + Subject
          </button>
        )}
        {view === "notes" && (
          <button type="button" className="btn btn-primary" onClick={handleNewNote}>
            + New Note
          </button>
        )}
        {view === "editor" && (
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <span className="badge badge-green">{saveStatus}</span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                flushPendingSave();
                setSelectedNoteId(null);
              }}
            >
              ← Back to Notes
            </button>
          </div>
        )}
      </div>

      {/* VIEW 1: FOLDERS */}
      {view === "folders" && (
        <>
          {folders.length === 0 ? (
            <div className="card" style={{ textAlign: "center", padding: "40px 20px" }}>
              <div style={{ fontSize: "36px", marginBottom: "8px" }}>📁</div>
              <h3 style={{ fontSize: "20px", marginBottom: "6px" }}>No folders yet</h3>
              <p className="muted" style={{ marginBottom: "16px" }}>
                Create your first folder (for example: Semester 1 or Computer Science).
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowFolderModal(true)}
              >
                + New Folder
              </button>
            </div>
          ) : (
            <div className="grid-3">
              {folders.map((folder) => (
                <div
                  key={folder.id}
                  className="card card-hover item-card"
                  onClick={() => {
                    setSelectedFolderId(folder.id);
                    setSelectedSubjectId(null);
                    setSelectedNoteId(null);
                  }}
                >
                  <button
                    type="button"
                    className="delete-x"
                    title="Delete folder"
                    onClick={(e) => handleDeleteFolder(e, folder)}
                  >
                    ×
                  </button>
                  <div style={{ fontSize: "32px", marginBottom: "10px" }}>
                    {folder.emoji || "📁"}
                  </div>
                  <div style={{ fontSize: "17px", fontWeight: 600, marginBottom: "4px" }}>
                    {folder.name}
                  </div>
                  <div className="muted" style={{ fontSize: "13px" }}>
                    {folder.subjects.length}{" "}
                    {folder.subjects.length === 1 ? "subject" : "subjects"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* VIEW 2: SUBJECTS */}
      {view === "subjects" && activeFolder && (
        <>
          {activeFolder.subjects.length === 0 ? (
            <div className="card" style={{ textAlign: "center", padding: "40px 20px" }}>
              <div style={{ fontSize: "36px", marginBottom: "8px" }}>📚</div>
              <h3 style={{ fontSize: "20px", marginBottom: "6px" }}>
                No subjects in {activeFolder.name}
              </h3>
              <p className="muted" style={{ marginBottom: "16px" }}>
                Add a subject to start writing notes inside this folder.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowSubjectModal(true)}
              >
                + Subject
              </button>
            </div>
          ) : (
            <div className="grid-3">
              {activeFolder.subjects.map((subj) => (
                <div
                  key={subj.id}
                  className="card card-hover item-card"
                  onClick={() => {
                    // Clicking a subject opens the notes LIST first (never auto-creates a note)
                    setSelectedSubjectId(subj.id);
                    setSelectedNoteId(null);
                  }}
                >
                  <button
                    type="button"
                    className="delete-x"
                    title="Delete subject"
                    onClick={(e) => handleDeleteSubject(e, subj)}
                  >
                    ×
                  </button>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px" }}>
                    <span
                      className="color-dot"
                      style={{ background: subj.color || "#c8f06b" }}
                    />
                    <span style={{ fontSize: "17px", fontWeight: 600 }}>{subj.name}</span>
                  </div>
                  <div className="muted" style={{ fontSize: "13px" }}>
                    {subj.notes.length} {subj.notes.length === 1 ? "note" : "notes"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* VIEW 3: NOTES LIST */}
      {view === "notes" && activeSubject && (
        <>
          {activeSubject.notes.length === 0 ? (
            <div className="card" style={{ textAlign: "center", padding: "40px 20px" }}>
              <div style={{ fontSize: "36px", marginBottom: "8px" }}>📝</div>
              <h3 style={{ fontSize: "20px", marginBottom: "6px" }}>
                No notes in {activeSubject.name}
              </h3>
              <p className="muted" style={{ marginBottom: "16px" }}>
                Create your first note to start building your study material.
              </p>
              <button type="button" className="btn btn-primary" onClick={handleNewNote}>
                + New Note
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {activeSubject.notes.map((note) => (
                <div
                  key={note.id}
                  className="note-row"
                  onClick={() => setSelectedNoteId(note.id)}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: "15.5px", marginBottom: "2px" }}>
                      {note.title || "Untitled Note"}
                    </div>
                    <div className="muted" style={{ fontSize: "13px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {previewText(note.content)}
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px", flexShrink: 0 }}>
                    <span className="subtle" style={{ fontSize: "12.5px" }}>
                      {note.updatedAt ? new Date(note.updatedAt).toLocaleDateString() : ""}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      title="Delete note"
                      onClick={(e) => handleDeleteNote(e, note)}
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* VIEW 4: EDITOR */}
      {view === "editor" && activeNote && (
        <div className="editor-wrap fade-in">
          <div className="editor-toolbar">
            <button type="button" className="toolbar-btn" onClick={() => runCommand("bold")}>
              <strong>B</strong>
            </button>
            <button type="button" className="toolbar-btn" onClick={() => runCommand("italic")}>
              <em>I</em>
            </button>
            <button type="button" className="toolbar-btn" onClick={() => runCommand("underline")}>
              <u>U</u>
            </button>
            <button
              type="button"
              className="toolbar-btn"
              onClick={() => runCommand("insertUnorderedList")}
            >
              • Bullet List
            </button>
            <button
              type="button"
              className="toolbar-btn"
              onClick={() => runCommand("insertOrderedList")}
            >
              1. Numbered
            </button>
            <button type="button" className="toolbar-btn" onClick={() => runCommand("undo")}>
              ↺ Undo
            </button>
            <button type="button" className="toolbar-btn" onClick={() => runCommand("redo")}>
              ↻ Redo
            </button>
          </div>

          <input
            type="text"
            className="editor-title"
            placeholder="Note title..."
            value={editTitle}
            onChange={handleTitleChange}
          />

          <div
            ref={editorRef}
            className="editor-body"
            contentEditable
            suppressContentEditableWarning
            onInput={handleBodyInput}
          />
        </div>
      )}

      {/* Modal: New Folder */}
      {showFolderModal && (
        <div className="modal-backdrop" onClick={() => setShowFolderModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: "22px", marginBottom: "14px" }}>New Folder</h3>
            <form onSubmit={handleCreateFolder}>
              <div className="field">
                <label>Choose Emoji</label>
                <div className="chips-row">
                  {FOLDER_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      className={`chip ${newFolderEmoji === em ? "selected" : ""}`}
                      onClick={() => setNewFolderEmoji(em)}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label htmlFor="folder-name">Folder Name</label>
                <input
                  id="folder-name"
                  type="text"
                  className="input"
                  placeholder="e.g. Semester 2"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  autoFocus
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setShowFolderModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Create Folder
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: New Subject */}
      {showSubjectModal && (
        <div className="modal-backdrop" onClick={() => setShowSubjectModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: "22px", marginBottom: "14px" }}>New Subject</h3>
            <form onSubmit={handleCreateSubject}>
              <div className="field">
                <label>Subject Color</label>
                <div className="chips-row">
                  {SUBJECT_COLORS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      className={`chip ${newSubjectColor === col ? "selected" : ""}`}
                      onClick={() => setNewSubjectColor(col)}
                      style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                    >
                      <span className="color-dot" style={{ background: col }} />
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label htmlFor="subject-name">Subject Name</label>
                <input
                  id="subject-name"
                  type="text"
                  className="input"
                  placeholder="e.g. Data Structures"
                  value={newSubjectName}
                  onChange={(e) => setNewSubjectName(e.target.value)}
                  autoFocus
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setShowSubjectModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Add Subject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
