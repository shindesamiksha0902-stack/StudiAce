import React, { useState } from "react";
import { useApp } from "../AppContext";
import { API } from "../api";

// Helper to flatten all notes inside a folder for checkbox selection
function getFolderNotes(folder) {
  const list = [];
  for (const subj of folder.subjects || []) {
    for (const note of subj.notes || []) {
      list.push({
        id: note.id,
        subject: subj.name,
        title: note.title || "Untitled Note",
        content: note.content || "",
      });
    }
  }
  return list;
}

export default function QPPage() {
  const { folders } = useApp();

  // Views: "setup" | "paper" | "answer" | "results"
  const [view, setView] = useState("setup");

  // Note Selector Tree state
  const [expandedFolders, setExpandedFolders] = useState({});
  const [selectedNoteIds, setSelectedNoteIds] = useState([]);

  // Paper configuration
  const [qtype, setQtype] = useState("mixed");
  const [difficulty, setDifficulty] = useState("Medium");
  const [count, setCount] = useState(5);
  const [totalMarks, setTotalMarks] = useState(25);
  const [syllabusText, setSyllabusText] = useState("");

  // Generated paper, answers, and grading results
  const [paper, setPaper] = useState(null);
  const [showAnswerKey, setShowAnswerKey] = useState(false);
  const [studentAnswers, setStudentAnswers] = useState({});
  const [grading, setGrading] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function toggleExpand(folderId) {
    setExpandedFolders((prev) => ({ ...prev, [folderId]: !prev[folderId] }));
  }

  function toggleNote(noteId) {
    setSelectedNoteIds((prev) =>
      prev.includes(noteId) ? prev.filter((id) => id !== noteId) : [...prev, noteId]
    );
  }

  function toggleFolderNotes(folder) {
    const folderNoteIds = getFolderNotes(folder).map((n) => n.id);
    if (folderNoteIds.length === 0) return;

    const allSelected = folderNoteIds.every((id) => selectedNoteIds.includes(id));
    if (allSelected) {
      setSelectedNoteIds((prev) => prev.filter((id) => !folderNoteIds.includes(id)));
    } else {
      setSelectedNoteIds((prev) => Array.from(new Set([...prev, ...folderNoteIds])));
    }
  }

  // Collect full note objects for selectedNoteIds
  function getSelectedNoteObjects() {
    if (selectedNoteIds.length === 0) return [];
    const out = [];
    for (const folder of folders) {
      for (const note of getFolderNotes(folder)) {
        if (selectedNoteIds.includes(note.id)) {
          out.push(note);
        }
      }
    }
    return out;
  }

  async function handleGeneratePaper(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    setShowAnswerKey(false);

    try {
      const selectedNotes = getSelectedNoteObjects();
      const data = await API.generateQP({
        folders,
        selectedNotes: selectedNotes.length > 0 ? selectedNotes : undefined,
        qtype,
        difficulty,
        count: Number(count),
        totalMarks: Number(totalMarks),
        syllabusText,
      });

      setPaper({
        title: data?.title || "Practice Question Paper",
        subject: data?.subject || "Study Notes",
        totalMarks: data?.totalMarks ?? totalMarks,
        timeMinutes: data?.timeMinutes ?? 30,
        instructions: data?.instructions || "Answer all questions.",
        questions: Array.isArray(data?.questions) ? data.questions : [],
      });
      setStudentAnswers({});
      setGrading(null);
      setView("paper");
    } catch (err) {
      setError(err.message || "Could not generate question paper.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCheckAnswers(e) {
    e.preventDefault();
    if (!paper) return;
    setError("");
    setLoading(true);

    try {
      const data = await API.checkAnswers({
        questions: paper.questions,
        studentAnswers,
      });
      setGrading({
        totalObtained: data?.totalObtained ?? 0,
        totalPossible: data?.totalPossible ?? paper.totalMarks,
        percentage: data?.percentage ?? 0,
        grade: data?.grade || "C",
        feedback: data?.feedback || "Check completed.",
        evaluations: Array.isArray(data?.evaluations) ? data.evaluations : [],
      });
      setView("results");
    } catch (err) {
      setError(err.message || "Failed to grade answers.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      {error && <div className="error-box">{error}</div>}

      {/* VIEW 1: SETUP */}
      {view === "setup" && (
        <form onSubmit={handleGeneratePaper} style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          {/* Note Selector Tree */}
          <div className="card">
            <div className="section-header" style={{ marginBottom: "10px" }}>
              <div>
                <h3 style={{ fontSize: "20px" }}>Select Source Notes</h3>
                <p className="muted" style={{ fontSize: "13px" }}>
                  Choose specific notes or leave empty to generate from all notes.
                </p>
              </div>
              <span className="badge badge-green">
                {selectedNoteIds.length} {selectedNoteIds.length === 1 ? "note" : "notes"} selected
              </span>
            </div>

            {folders.length === 0 ? (
              <p className="muted" style={{ fontSize: "13.5px" }}>
                No folders found yet. Add notes first or enter an extra syllabus below.
              </p>
            ) : (
              <div>
                {folders.map((folder) => {
                  const fNotes = getFolderNotes(folder);
                  const selectedCount = fNotes.filter((n) =>
                    selectedNoteIds.includes(n.id)
                  ).length;
                  const allChecked = fNotes.length > 0 && selectedCount === fNotes.length;
                  const partial = selectedCount > 0 && selectedCount < fNotes.length;
                  const isOpen = !!expandedFolders[folder.id];

                  return (
                    <div key={folder.id} className="tree-folder">
                      <div className="tree-folder-head" onClick={() => toggleExpand(folder.id)}>
                        <input
                          type="checkbox"
                          checked={allChecked}
                          ref={(el) => {
                            if (el) el.indeterminate = partial;
                          }}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => toggleFolderNotes(folder)}
                          style={{ accentColor: "var(--accent)" }}
                        />
                        <span style={{ fontWeight: 600, flex: 1 }}>
                          {folder.emoji || "📁"} {folder.name}{" "}
                          {partial && (
                            <span className="badge" style={{ marginLeft: "6px" }}>
                              - ({selectedCount}/{fNotes.length})
                            </span>
                          )}
                        </span>
                        <span className="muted" style={{ fontSize: "12.5px" }}>
                          {isOpen ? "▾ Hide" : "▸ Expand"}
                        </span>
                      </div>

                      {isOpen && (
                        <div className="tree-body">
                          {(folder.subjects || []).length === 0 ? (
                            <div className="muted" style={{ fontSize: "13px" }}>
                              No subjects in this folder.
                            </div>
                          ) : (
                            folder.subjects.map((subj) => (
                              <div key={subj.id} className="tree-subject">
                                <div className="tree-subject-title">
                                  <span
                                    className="color-dot"
                                    style={{ background: subj.color || "#c8f06b" }}
                                  />
                                  <span>{subj.name}</span>
                                </div>
                                {(subj.notes || []).length === 0 ? (
                                  <div className="subtle" style={{ fontSize: "12.5px", paddingLeft: "18px" }}>
                                    No notes
                                  </div>
                                ) : (
                                  subj.notes.map((note) => (
                                    <label key={note.id} className="tree-note-row">
                                      <input
                                        type="checkbox"
                                        checked={selectedNoteIds.includes(note.id)}
                                        onChange={() => toggleNote(note.id)}
                                        style={{ accentColor: "var(--accent)" }}
                                      />
                                      <span>{note.title || "Untitled Note"}</span>
                                    </label>
                                  ))
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Paper Options */}
          <div className="card">
            <h3 style={{ fontSize: "20px", marginBottom: "14px" }}>Paper Settings</h3>
            <div className="grid-4">
              <div className="field">
                <label htmlFor="qp-type">Question Type</label>
                <select
                  id="qp-type"
                  className="select"
                  value={qtype}
                  onChange={(e) => setQtype(e.target.value)}
                >
                  <option value="mixed">Mixed</option>
                  <option value="mcq">MCQ Only</option>
                  <option value="theory">Theory</option>
                  <option value="short">Short Answer</option>
                  <option value="truefalse">True / False</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="qp-diff">Difficulty</label>
                <select
                  id="qp-diff"
                  className="select"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="qp-count">Questions</label>
                <select
                  id="qp-count"
                  className="select"
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                >
                  {[5, 10, 15, 20].map((c) => (
                    <option key={c} value={c}>
                      {c} questions
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="qp-marks">Total Marks</label>
                <select
                  id="qp-marks"
                  className="select"
                  value={totalMarks}
                  onChange={(e) => setTotalMarks(Number(e.target.value))}
                >
                  {[25, 50, 100].map((m) => (
                    <option key={m} value={m}>
                      {m} marks
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <label htmlFor="qp-extra">Extra Syllabus / Focus Instructions (Optional)</label>
              <textarea
                id="qp-extra"
                className="textarea"
                placeholder="Any extra topic focus or exam format notes..."
                value={syllabusText}
                onChange={(e) => setSyllabusText(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? "Generating Paper..." : "Generate Question Paper"}
            </button>
          </div>
        </form>
      )}

      {/* VIEW 2: GENERATED PAPER */}
      {view === "paper" && paper && (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }} className="fade-in">
          <div className="card">
            <div className="section-header" style={{ marginBottom: "10px" }}>
              <div>
                <span className="badge badge-green" style={{ marginBottom: "6px" }}>
                  {paper.subject}
                </span>
                <h3 style={{ fontSize: "26px" }}>{paper.title}</h3>
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button type="button" className="btn btn-sm" onClick={() => setView("setup")}>
                  New Paper
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setShowAnswerKey((s) => !s)}
                >
                  {showAnswerKey ? "Hide Answers" : "Show Answers"}
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => setView("answer")}
                >
                  Answer this Paper
                </button>
              </div>
            </div>

            <div className="chips-row" style={{ marginBottom: "10px" }}>
              <span className="badge">⏱ {paper.timeMinutes} mins</span>
              <span className="badge">🎯 {paper.totalMarks} marks</span>
              <span className="badge">{paper.questions.length} questions</span>
            </div>
            <p className="muted" style={{ fontSize: "13.5px" }}>
              {paper.instructions}
            </p>
          </div>

          {/* Optional Answer Key Panel */}
          {showAnswerKey && (
            <div
              className="card fade-in"
              style={{ borderColor: "var(--accent-dim2)", background: "var(--bg3)" }}
            >
              <h3 style={{ fontSize: "20px", marginBottom: "12px", color: "var(--accent)" }}>
                Answer Key
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {paper.questions.map((q, idx) => (
                  <div
                    key={idx}
                    style={{
                      paddingBottom: "10px",
                      borderBottom: "1px solid var(--border)",
                      fontSize: "14px",
                    }}
                  >
                    <strong>Q{q.number || idx + 1}</strong>{" "}
                    <span className="badge" style={{ marginLeft: "6px" }}>
                      {q.topic || "General"}
                    </span>
                    <div style={{ marginTop: "4px", color: "var(--text)" }}>
                      Answer: {q.answer || "See study notes."}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Question Cards */}
          {paper.questions.map((q, idx) => (
            <div key={idx} className="card">
              <div style={{ display: "flex", justifyContent: "space-between", gap: "10px", flexWrap: "wrap", marginBottom: "10px" }}>
                <div className="chips-row">
                  <span className="badge badge-blue">Q{q.number || idx + 1}</span>
                  <span className="badge">{(q.type || "short").toUpperCase()}</span>
                  <span className="badge">{q.topic || "General"}</span>
                </div>
                <span className="badge badge-green">{q.marks || 1} marks</span>
              </div>

              <p style={{ fontSize: "15.5px", fontWeight: 500, marginBottom: "10px" }}>
                {q.question}
              </p>

              {Array.isArray(q.options) && q.options.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: "6px", paddingLeft: "8px" }}>
                  {q.options.map((opt, oIdx) => (
                    <div key={oIdx} className="muted" style={{ fontSize: "14px" }}>
                      {String.fromCharCode(65 + oIdx)}. {opt}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* VIEW 3: ANSWER MODE */}
      {view === "answer" && paper && (
        <form onSubmit={handleCheckAnswers} style={{ display: "flex", flexDirection: "column", gap: "16px" }} className="fade-in">
          <div className="card">
            <div className="section-header" style={{ marginBottom: 0 }}>
              <div>
                <h3 style={{ fontSize: "24px" }}>{paper.title}</h3>
                <p className="muted" style={{ fontSize: "13.5px" }}>
                  Complete your answers below and submit for AI grading.
                </p>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => setView("paper")}>
                ← Back to Paper
              </button>
            </div>
          </div>

          {paper.questions.map((q, idx) => {
            const isChoice = q.type === "mcq" || q.type === "truefalse";
            const options =
              q.type === "truefalse"
                ? ["True", "False"]
                : Array.isArray(q.options)
                ? q.options
                : [];

            return (
              <div key={idx} className="card">
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                  <span className="badge badge-blue">
                    Q{q.number || idx + 1} • {(q.type || "short").toUpperCase()}
                  </span>
                  <span className="badge badge-green">{q.marks || 1} marks</span>
                </div>
                <p style={{ fontWeight: 500, marginBottom: "12px" }}>{q.question}</p>

                {isChoice && options.length > 0 ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {options.map((opt, oIdx) => (
                      <label
                        key={oIdx}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                          padding: "9px 12px",
                          background: "var(--bg3)",
                          borderRadius: "var(--radius-sm)",
                          border:
                            studentAnswers[idx] === opt
                              ? "1px solid var(--accent)"
                              : "1px solid var(--border)",
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="radio"
                          name={`q-${idx}`}
                          value={opt}
                          checked={studentAnswers[idx] === opt}
                          onChange={() =>
                            setStudentAnswers((prev) => ({ ...prev, [idx]: opt }))
                          }
                          style={{ accentColor: "var(--accent)" }}
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <textarea
                    className="textarea"
                    placeholder="Write your answer here..."
                    value={studentAnswers[idx] || ""}
                    onChange={(e) =>
                      setStudentAnswers((prev) => ({ ...prev, [idx]: e.target.value }))
                    }
                  />
                )}
              </div>
            );
          })}

          <div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? "Grading Answers..." : "Check My Answers"}
            </button>
          </div>
        </form>
      )}

      {/* VIEW 4: RESULTS */}
      {view === "results" && grading && paper && (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }} className="fade-in">
          <div className="card">
            <div className="section-header" style={{ marginBottom: "12px" }}>
              <div>
                <span className="badge badge-green">Grade: {grading.grade}</span>
                <h3 style={{ fontSize: "28px", marginTop: "6px" }}>
                  {grading.totalObtained} / {grading.totalPossible} ({grading.percentage}%)
                </h3>
              </div>
              <div style={{ display: "flex", gap: "8px" }}>
                <button type="button" className="btn btn-sm" onClick={() => setView("answer")}>
                  Retry Paper
                </button>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => setView("setup")}>
                  New Paper
                </button>
              </div>
            </div>

            <div className="progress-track" style={{ marginBottom: "12px" }}>
              <div
                className="progress-fill"
                style={{
                  width: `${Math.min(100, Math.max(0, grading.percentage))}%`,
                  background:
                    grading.percentage >= 75
                      ? "var(--accent)"
                      : grading.percentage >= 50
                      ? "var(--amber)"
                      : "var(--red)",
                }}
              />
            </div>

            <p className="muted">{grading.feedback}</p>
          </div>

          {grading.evaluations.map((ev, idx) => {
            const status =
              ev.marksObtained >= ev.marksPossible
                ? "correct"
                : ev.marksObtained > 0
                ? "partial"
                : "wrong";
            const badgeClass =
              status === "correct"
                ? "badge-green"
                : status === "partial"
                ? "badge-amber"
                : "badge-red";

            return (
              <div key={idx} className="card">
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", marginBottom: "8px" }}>
                  <div className="chips-row">
                    <span className="badge">Q{ev.number || idx + 1}</span>
                    <span className={`badge ${badgeClass}`}>
                      {status.toUpperCase()} ({ev.marksObtained}/{ev.marksPossible})
                    </span>
                    <span className="badge">{ev.topic || "General"}</span>
                  </div>
                </div>
                <p style={{ fontWeight: 500, marginBottom: "6px" }}>
                  {paper.questions[idx]?.question || ""}
                </p>
                <div className="muted" style={{ fontSize: "13.5px", marginBottom: "6px" }}>
                  <strong>Your Answer:</strong> {studentAnswers[idx] || "(No answer given)"}
                </div>
                <div style={{ fontSize: "14px", color: "var(--text)" }}>
                  <strong>Feedback:</strong> {ev.feedback}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
