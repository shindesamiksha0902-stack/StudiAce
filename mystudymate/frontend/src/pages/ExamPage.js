import React, { useState, useEffect } from "react";
import { useApp } from "../AppContext";
import { API } from "../api";

const LOADING_MESSAGES = [
  "Scanning your study folders and notes...",
  "Calculating daily hours and priorities...",
  "Building your personalized exam roadmap...",
  "Finalizing your day-by-day study schedule...",
];

export default function ExamPage() {
  const { folders } = useApp();

  const [step, setStep] = useState(1); // 1: folders, 2: exam details, 3: result
  const [selectedFolderIds, setSelectedFolderIds] = useState([]);

  const [examName, setExamName] = useState("");
  const [examDate, setExamDate] = useState("");
  const [hoursPerDay, setHoursPerDay] = useState(4);
  const [difficulty, setDifficulty] = useState("Medium");
  const [syllabusText, setSyllabusText] = useState("");

  const [loading, setLoading] = useState(false);
  const [loadingMsgIdx, setLoadingMsgIdx] = useState(0);
  const [error, setError] = useState("");
  const [strategy, setStrategy] = useState(null);

  // Rotate status message while waiting for AI
  useEffect(() => {
    if (!loading) return;
    const timer = setInterval(() => {
      setLoadingMsgIdx((i) => (i + 1) % LOADING_MESSAGES.length);
    }, 1800);
    return () => clearInterval(timer);
  }, [loading]);

  function toggleFolder(id) {
    setSelectedFolderIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleGenerate(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    setLoadingMsgIdx(0);

    // If no folders were explicitly selected, use all folders
    const activeFolders =
      selectedFolderIds.length > 0
        ? folders.filter((f) => selectedFolderIds.includes(f.id))
        : folders;

    try {
      const data = await API.examStrategy({
        folders: activeFolders,
        examName: examName.trim() || "Upcoming Exam",
        examDate,
        hoursPerDay: Number(hoursPerDay) || 4,
        difficulty,
        syllabusText,
      });

      // Apply defensive defaults so "undefined" can never render
      setStrategy({
        examName: data?.examName || examName.trim() || "Upcoming Exam",
        daysLeft: data?.daysLeft ?? 14,
        totalHours: data?.totalHours ?? 56,
        insight: data?.insight || "Stay focused on high-priority subjects first.",
        strengths: Array.isArray(data?.strengths) ? data.strengths : [],
        weaknesses: Array.isArray(data?.weaknesses) ? data.weaknesses : [],
        subjects: Array.isArray(data?.subjects) ? data.subjects : [],
        weekPlan: Array.isArray(data?.weekPlan) ? data.weekPlan : [],
        tips: Array.isArray(data?.tips) ? data.tips : [],
      });
      setStep(3);
    } catch (err) {
      setError(err.message || "Could not generate exam strategy.");
    } finally {
      setLoading(false);
    }
  }

  function priorityBadgeClass(priority) {
    const p = String(priority || "").toLowerCase();
    if (p === "high") return "badge badge-high";
    if (p === "low") return "badge badge-low";
    return "badge badge-medium";
  }

  if (loading) {
    return (
      <div className="card" style={{ textAlign: "center", padding: "52px 24px" }}>
        <div className="spinner" />
        <h3 style={{ fontSize: "22px", marginBottom: "8px" }}>Creating Exam Strategy</h3>
        <p className="muted">{LOADING_MESSAGES[loadingMsgIdx]}</p>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      {/* Step Indicator */}
      <div className="chips-row">
        <span className={`chip ${step === 1 ? "selected" : ""}`}>1. Select Folders</span>
        <span className={`chip ${step === 2 ? "selected" : ""}`}>2. Exam Details</span>
        <span className={`chip ${step === 3 ? "selected" : ""}`}>3. Strategy Plan</span>
      </div>

      {error && <div className="error-box">{error}</div>}

      {/* STEP 1: Select Folders */}
      {step === 1 && (
        <div className="card fade-in">
          <div className="section-header">
            <div>
              <h3 style={{ fontSize: "22px" }}>Choose Study Folders</h3>
              <p className="muted" style={{ fontSize: "13.5px" }}>
                Select the folders to include in your exam plan (leave none selected to include all).
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setStep(2)}
            >
              Next: Exam Details →
            </button>
          </div>

          {folders.length === 0 ? (
            <p className="muted">
              No folders yet — you can still continue and enter your syllabus in the next step.
            </p>
          ) : (
            <div className="grid-3">
              {folders.map((folder) => {
                const isSelected = selectedFolderIds.includes(folder.id);
                return (
                  <div
                    key={folder.id}
                    className="card card-hover"
                    style={{
                      borderColor: isSelected ? "var(--accent)" : "var(--border)",
                      background: isSelected ? "var(--accent-dim)" : "var(--bg3)",
                    }}
                    onClick={() => toggleFolder(folder.id)}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: "26px" }}>{folder.emoji || "📁"}</span>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}}
                        style={{ accentColor: "var(--accent)", width: "16px", height: "16px" }}
                      />
                    </div>
                    <div style={{ fontWeight: 600, marginTop: "8px" }}>{folder.name}</div>
                    <div className="muted" style={{ fontSize: "13px" }}>
                      {folder.subjects.length} subjects
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* STEP 2: Exam Details Form */}
      {step === 2 && (
        <div className="card fade-in">
          <div className="section-header">
            <h3 style={{ fontSize: "22px" }}>Exam Details</h3>
            <button type="button" className="btn btn-sm" onClick={() => setStep(1)}>
              ← Back
            </button>
          </div>

          <form onSubmit={handleGenerate}>
            <div className="grid-2">
              <div className="field">
                <label htmlFor="exam-name">Exam Name</label>
                <input
                  id="exam-name"
                  type="text"
                  className="input"
                  placeholder="e.g. Midterm Computer Science"
                  value={examName}
                  onChange={(e) => setExamName(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="exam-date">Exam Date</label>
                <input
                  id="exam-date"
                  type="date"
                  className="input"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="exam-hours">Study Hours / Day</label>
                <select
                  id="exam-hours"
                  className="select"
                  value={hoursPerDay}
                  onChange={(e) => setHoursPerDay(Number(e.target.value))}
                >
                  {[1, 2, 3, 4, 5, 6, 8, 10].map((h) => (
                    <option key={h} value={h}>
                      {h} {h === 1 ? "hour" : "hours"} / day
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="exam-diff">Difficulty</label>
                <select
                  id="exam-diff"
                  className="select"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>
            </div>

            <div className="field">
              <label htmlFor="exam-syllabus">Optional Syllabus / Extra Topics</label>
              <textarea
                id="exam-syllabus"
                className="textarea"
                placeholder="Paste key chapters, exam weightage, or weak areas..."
                value={syllabusText}
                onChange={(e) => setSyllabusText(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary">
              Generate Strategy
            </button>
          </form>
        </div>
      )}

      {/* STEP 3: Strategy Result */}
      {step === 3 && strategy && (
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }} className="fade-in">
          {/* Header with Chips */}
          <div className="card">
            <div className="section-header" style={{ marginBottom: "10px" }}>
              <h3 style={{ fontSize: "26px" }}>{strategy.examName}</h3>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setStep(1)}
              >
                New Strategy
              </button>
            </div>
            <div className="chips-row">
              <span className="badge badge-green">{strategy.daysLeft} days left</span>
              <span className="badge badge-blue">{strategy.totalHours} total hours</span>
              <span className="badge">{strategy.subjects.length} subjects</span>
            </div>
            <div
              style={{
                marginTop: "14px",
                padding: "14px",
                borderRadius: "var(--radius-sm)",
                background: "var(--accent-dim)",
                border: "1px solid var(--accent-dim2)",
              }}
            >
              <strong style={{ color: "var(--accent)" }}>AI Insight: </strong>
              <span>{strategy.insight}</span>
            </div>
          </div>

          {/* Strengths & Focus Areas */}
          <div className="grid-2">
            <div className="card">
              <h3 style={{ fontSize: "19px", marginBottom: "10px", color: "var(--accent)" }}>
                Strengths
              </h3>
              {strategy.strengths.length === 0 ? (
                <p className="muted">No specific strengths listed.</p>
              ) : (
                <ul style={{ paddingLeft: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
                  {strategy.strengths.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="card">
              <h3 style={{ fontSize: "19px", marginBottom: "10px", color: "var(--amber)" }}>
                Focus Areas
              </h3>
              {strategy.weaknesses.length === 0 ? (
                <p className="muted">No specific focus areas listed.</p>
              ) : (
                <ul style={{ paddingLeft: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
                  {strategy.weaknesses.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Subject Priorities Table */}
          <div className="card">
            <h3 style={{ fontSize: "20px", marginBottom: "12px" }}>Subject Priorities</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Subject</th>
                    <th>Folder</th>
                    <th>Priority</th>
                    <th>Hours</th>
                    <th>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {strategy.subjects.map((sub, idx) => (
                    <tr key={idx}>
                      <td style={{ fontWeight: 600 }}>{sub.name || "Subject"}</td>
                      <td className="muted">{sub.folder || "General"}</td>
                      <td>
                        <span className={priorityBadgeClass(sub.priority)}>
                          {sub.priority || "Medium"}
                        </span>
                      </td>
                      <td>{sub.hoursAllocated ?? 0} hrs</td>
                      <td className="muted">{sub.reason || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Day-by-Day Plan */}
          <div className="card">
            <h3 style={{ fontSize: "20px", marginBottom: "12px" }}>Day-by-Day Plan</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {strategy.weekPlan.map((dayItem, idx) => (
                <div
                  key={idx}
                  style={{
                    background: "var(--bg3)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-sm)",
                    padding: "14px",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", marginBottom: "8px" }}>
                    <strong>{dayItem.day || `Day ${idx + 1}`}</strong>
                    <span className="badge badge-green">{dayItem.focus || "Revision"}</span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    {(Array.isArray(dayItem.tasks) ? dayItem.tasks : []).map((t, tIdx) => (
                      <div key={tIdx} style={{ fontSize: "13.5px", display: "flex", gap: "10px", flexWrap: "wrap" }}>
                        <span className="badge">{t.time || "1 hr"}</span>
                        <span style={{ fontWeight: 600 }}>{t.subject || "Study"}:</span>
                        <span className="muted">{t.task || "Review material"}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* AI Tips */}
          {strategy.tips.length > 0 && (
            <div className="card">
              <h3 style={{ fontSize: "20px", marginBottom: "10px" }}>AI Study Tips</h3>
              <ul style={{ paddingLeft: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
                {strategy.tips.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
