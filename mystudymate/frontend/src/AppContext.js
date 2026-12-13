import React, { createContext, useContext, useState, useEffect } from "react";

// Keep app name and tagline in one place so renaming is easy
export const APP_NAME = "MyStudyMate";
export const APP_TAGLINE = "Your AI Study Companion";

// LocalStorage keys
const KEYS = {
  session: "msm_session",
  folders: "msm_folders",
  marks: "msm_marks",
  burnout: "msm_burnout",
};

// Safe helper to read JSON from localStorage
function loadStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    return fallback;
  }
}

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [user, setUser] = useState(() => loadStorage(KEYS.session, null));
  const [folders, setFolders] = useState(() => loadStorage(KEYS.folders, []));
  const [marks, setMarks] = useState(() => loadStorage(KEYS.marks, []));
  const [burnoutHistory, setBurnoutHistory] = useState(() =>
    loadStorage(KEYS.burnout, [])
  );

  // Sync user session to localStorage
  useEffect(() => {
    try {
      if (user) {
        localStorage.setItem(KEYS.session, JSON.stringify(user));
      } else {
        localStorage.removeItem(KEYS.session);
      }
    } catch (err) {
      // Ignore storage quota errors
    }
  }, [user]);

  // Sync folders > subjects > notes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(KEYS.folders, JSON.stringify(folders));
    } catch (err) {}
  }, [folders]);

  // Sync marks history to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(KEYS.marks, JSON.stringify(marks));
    } catch (err) {}
  }, [marks]);

  // Sync burnout check-in history to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(KEYS.burnout, JSON.stringify(burnoutHistory));
    } catch (err) {}
  }, [burnoutHistory]);

  // Auth actions
  function login(userData) {
    setUser(userData);
  }

  function logout() {
    setUser(null);
    try {
      localStorage.removeItem(KEYS.session);
    } catch (err) {}
  }

  // Folder helpers
  function addFolder(name, emoji) {
    const newFolder = {
      id: Date.now().toString(),
      name: name.trim(),
      emoji: emoji || "📁",
      subjects: [],
    };
    setFolders((prev) => [...prev, newFolder]);
    return newFolder;
  }

  function deleteFolder(folderId) {
    setFolders((prev) => prev.filter((f) => f.id !== folderId));
  }

  // Subject helpers
  function addSubject(folderId, name, color) {
    const newSubject = {
      id: Date.now().toString(),
      name: name.trim(),
      color: color || "#c8f06b",
      notes: [],
    };
    setFolders((prev) =>
      prev.map((f) =>
        f.id === folderId
          ? { ...f, subjects: [...f.subjects, newSubject] }
          : f
      )
    );
    return newSubject;
  }

  function deleteSubject(folderId, subjectId) {
    setFolders((prev) =>
      prev.map((f) =>
        f.id === folderId
          ? { ...f, subjects: f.subjects.filter((s) => s.id !== subjectId) }
          : f
      )
    );
  }

  // Note helpers
  function addNote(folderId, subjectId) {
    const newNote = {
      id: Date.now().toString(),
      title: "Untitled Note",
      content: "",
      updatedAt: new Date().toISOString(),
    };
    setFolders((prev) =>
      prev.map((f) =>
        f.id === folderId
          ? {
              ...f,
              subjects: f.subjects.map((s) =>
                s.id === subjectId
                  ? { ...s, notes: [newNote, ...s.notes] }
                  : s
              ),
            }
          : f
      )
    );
    return newNote;
  }

  function saveNote(folderId, subjectId, noteId, title, content) {
    setFolders((prev) =>
      prev.map((f) =>
        f.id === folderId
          ? {
              ...f,
              subjects: f.subjects.map((s) =>
                s.id === subjectId
                  ? {
                      ...s,
                      notes: s.notes.map((n) =>
                        n.id === noteId
                          ? {
                              ...n,
                              title: title || "Untitled Note",
                              content,
                              updatedAt: new Date().toISOString(),
                            }
                          : n
                      ),
                    }
                  : s
              ),
            }
          : f
      )
    );
  }

  function deleteNote(folderId, subjectId, noteId) {
    setFolders((prev) =>
      prev.map((f) =>
        f.id === folderId
          ? {
              ...f,
              subjects: f.subjects.map((s) =>
                s.id === subjectId
                  ? { ...s, notes: s.notes.filter((n) => n.id !== noteId) }
                  : s
              ),
            }
          : f
      )
    );
  }

  // Marks tracker helpers
  function addMark(subject, exam, got, total) {
    const gotNum = Number(got);
    const totalNum = Number(total) || 1;
    const pct = Math.round((gotNum / totalNum) * 100);
    const entry = {
      id: Date.now().toString(),
      subject: subject.trim(),
      exam: exam.trim(),
      got: gotNum,
      total: totalNum,
      pct,
      date: new Date().toISOString().slice(0, 10),
    };
    setMarks((prev) => [entry, ...prev]);
    return entry;
  }

  function removeMark(id) {
    setMarks((prev) => prev.filter((m) => m.id !== id));
  }

  // Burnout check-in helper: one entry per date, max 30 entries kept
  function saveCheckin(data) {
    const today = new Date().toISOString().slice(0, 10);
    const entry = {
      ...data,
      id: Date.now().toString(),
      date: today,
    };
    setBurnoutHistory((prev) => {
      const withoutToday = prev.filter((item) => item.date !== today);
      const updated = [entry, ...withoutToday];
      return updated.slice(0, 30);
    });
  }

  // Computed note stats across all folders
  const stats = {
    folders: folders.length,
    subjects: folders.reduce(
      (sum, f) => sum + (Array.isArray(f.subjects) ? f.subjects.length : 0),
      0
    ),
    notes: folders.reduce(
      (sum, f) =>
        sum +
        (Array.isArray(f.subjects)
          ? f.subjects.reduce(
              (sSum, s) => sSum + (Array.isArray(s.notes) ? s.notes.length : 0),
              0
            )
          : 0),
      0
    ),
  };

  return (
    <AppContext.Provider
      value={{
        user,
        folders,
        marks,
        burnoutHistory,
        stats,
        login,
        logout,
        addFolder,
        deleteFolder,
        addSubject,
        deleteSubject,
        addNote,
        saveNote,
        deleteNote,
        addMark,
        removeMark,
        saveCheckin,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
