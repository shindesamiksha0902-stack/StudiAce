import React, { useState } from "react";
import { useApp } from "../AppContext";
import { API } from "../api";

export default function GapsPage() {
  const { folders, marks, addMark, removeMark } = useApp();

  // Marks Tracker always-visible form state
  const [mSubject, setMSubject] = useState("");
  const [mExam, setMExam] = useState("");
  const [mGot, setMGot] = useState("");
  const [mTotal, setMTotal] = useState("");

  // Question Paper Analysis input state
  const [inputTab, setInputTab] = useState("text"); // "text" | "image" | "doc"
  const [paperText, setPaperText] = useState("");
  const [imagePreview, setImagePreview] = useState("");
  const [docName, setDocName] = useState("");
  const [docText, setDocText] = useState("");

  // Optional simultaneous mark addition checkbox
  const [alsoAddMark, setAlsoAddMark] = useState(false);
  const [aSubject, setASubject] = useState("");
  const [aExam, setAExam] = useState("");
  const [aGot, setAGot] = useState("");
  const [aTotal, setATotal] = useState("");

  // Analysis results and UI toggles (all useState setters properly defined)
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [showStrong, setShowStrong] = useState(true);
  const [showWeak, setShowWeak] = useState(true);

  function handleAddMark(e) {
    e.preventDefault();
    setError("");
    if (!mSubject.trim() || !mExam.trim() || mGot === "" || mTotal === "") {
      setError("Please fill in Subject, Test, Got, and Total to add a mark.");
      return;
    }
    addMark(mSubject, mExam, Number(mGot), Number(mTotal));
    setMSubject("");
    setMExam("");
    setMGot("");
    setMTotal("");
  }

  function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(String(reader.result || ""));
    };
    reader.readAsDataURL(file);
  }

  function handleDocUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setDocText(String(reader.result || ""));
    };
    reader.readAsText(file);
  }

  // Compute trend arrow vs previous entry for the same subject (marks are newest-first)
  function getTrendArrow(index, currentMark) {
    const olderSameSubject = marks
      .slice(index + 1)
      .find(
        (m) => m.subject.toLowerCase() === currentMark.subject.toLowerCase()
      );
    if (!olderSameSubject) return "—";
    if (currentMark.pct > olderSameSubject.pct) return "↑";
    if (currentMark.pct < olderSameSubject.pct) return "↓";
    return "→";
  }

  function scorePillClass(pct) {
    if (pct >= 75) return "score-pill score-green";
    if (pct >= 50) return "score-pill score-amber";
    return "score-pill score-red";
  }

  async function handleAnalyze(e) {
    e.preventDefault();
    setError("");

    let updatedMarks = marks;
    if (alsoAddMark) {
      if (!aSubject.trim() || !aExam.trim() || aGot === "" || aTotal === "") {
        setError("Please fill in Subject, Test, Got, and Total or uncheck 'Also add marks'.");
        return;
      }
      const newEntry = addMark(aSubject, aExam, Number(aGot), Number(aTotal));
      updatedMarks = [newEntry, ...marks];
    }

    // Never send base64 image payloads to Groq (text-only backend)
    let questionPaperText = "";
    if (inputTab === "text") {
      questionPaperText = paperText.trim();
    } else if (inputTab === "image") {
      questionPaperText =
        "Student uploaded a question paper image. Analyze knowledge gaps from their saved notes and marks history.";
    } else {
      questionPaperText = docText.trim();
    }

    setLoading(true);
    try {
      const data = await API.analyzeGaps({
        questionPaperText,
        folders,
        marksHistory: updatedMarks,
      });

      setResult({
        strongAreas: Array.isArray(data?.strongAreas) ? data.strongAreas : [],
        weakAreas: Array.isArray(data?.weakAreas) ? data.weakAreas : [],
        overallScore: data?.overallScore ?? 65,
        trend: data?.trend || "stable",
        insight: data?.insight || "Review your weak areas and keep tracking your scores.",
        recommendations: Array.isArray(data?.recommendations)
          ? data.recommendations
          : [],
      });
    } catch (err) {
      setError(err.message || "Gap analysis failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
      {error && <div className="error-box">{error}</div>}

      {/* SECTION 1: MARKS TRACKER (Form always visible) */}
      <div className="card">
        <h3 style={{ fontSize: "22px", marginBottom: "14px" }}>Marks Tracker</h3>

        <form onSubmit={handleAddMark} className="grid-4" style={{ alignItems: "end", marginBottom: "18px" }}>
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="m-subj">Subject</label>
            <input
              id="m-subj"
              type="text"
              className="input"
              placeholder="e.g. Physics"
              value={mSubject}
              onChange={(e) => setMSubject(e.target.value)}
            />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="m-exam">Test / Exam</label>
            <input
              id="m-exam"
              type="text"
              className="input"
              placeholder="e.g. Quiz 1"
              value={mExam}
              onChange={(e) => setMExam(e.target.value)}
            />
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            <div className="field" style={{ marginBottom: 0, flex: 1 }}>
              <label htmlFor="m-got">Got</label>
              <input
                id="m-got"
                type="number"
                className="input"
                placeholder="42"
                value={mGot}
                onChange={(e) => setMGot(e.target.value)}
              />
            </div>
            <div className="field" style={{ marginBottom: 0, flex: 1 }}>
              <label htmlFor="m-total">Total</label>
              <input
                id="m-total"
                type="number"
                className="input"
                placeholder="50"
                value={mTotal}
                onChange={(e) => setMTotal(e.target.value)}
              />
            </div>
          </div>
          <button type="submit" className="btn btn-primary">
            Add
          </button>
        </form>

        {marks.length === 0 ? (
          <p className="muted" style={{ fontSize: "13.5px" }}>
            No marks logged yet. Add a test score above to track progress and trends.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Subject</th>
                  <th>Test</th>
                  <th>Marks</th>
                  <th>Score %</th>
                  <th>Trend</th>
                  <th>Date</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {marks.map((m, idx) => (
                  <tr key={m.id}>
                    <td style={{ fontWeight: 600 }}>{m.subject}</td>
                    <td>{m.exam}</td>
                    <td>
                      {m.got} / {m.total}
                    </td>
                    <td>
                      <span className={scorePillClass(m.pct)}>{m.pct}%</span>
                    </td>
                    <td style={{ fontWeight: 700 }}>{getTrendArrow(idx, m)}</td>
                    <td className="muted">{m.date}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => removeMark(m.id)}
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* SECTION 2: QUESTION PAPER ANALYSIS */}
      <div className="card">
        <h3 style={{ fontSize: "22px", marginBottom: "12px" }}>
          Question Paper & Gap Analysis
        </h3>

        <div className="tabs" style={{ maxWidth: "360px" }}>
          <button
            type="button"
            className={`tab-btn ${inputTab === "text" ? "active" : ""}`}
            onClick={() => setInputTab("text")}
          >
            Text
          </button>
          <button
            type="button"
            className={`tab-btn ${inputTab === "image" ? "active" : ""}`}
            onClick={() => setInputTab("image")}
          >
            Image
          </button>
          <button
            type="button"
            className={`tab-btn ${inputTab === "doc" ? "active" : ""}`}
            onClick={() => setInputTab("doc")}
          >
            Doc (.txt)
          </button>
        </div>

        <form onSubmit={handleAnalyze}>
          {inputTab === "text" && (
            <div className="field">
              <label htmlFor="gap-text">Paste Question Paper or Topics</label>
              <textarea
                id="gap-text"
                className="textarea"
                placeholder="Paste questions from an exam or topics you struggled with..."
                value={paperText}
                onChange={(e) => setPaperText(e.target.value)}
              />
            </div>
          )}

          {inputTab === "image" && (
            <div className="field">
              <label htmlFor="gap-img">Upload Question Paper Image</label>
              <input
                id="gap-img"
                type="file"
                accept="image/*"
                className="input"
                onChange={handleImageUpload}
              />
              <p className="muted" style={{ fontSize: "12.5px", marginTop: "6px" }}>
                Note: Groq is text-only, so real image reading requires a vision-capable model.
                Preview stays in your browser and analysis uses your notes and marks history.
              </p>
              {imagePreview && (
                <img
                  src={imagePreview}
                  alt="Question paper preview"
                  style={{
                    marginTop: "10px",
                    maxHeight: "220px",
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid var(--border)",
                    objectFit: "contain",
                  }}
                />
              )}
            </div>
          )}

          {inputTab === "doc" && (
            <div className="field">
              <label htmlFor="gap-doc">Upload .txt Document</label>
              <input
                id="gap-doc"
                type="file"
                accept=".txt"
                className="input"
                onChange={handleDocUpload}
              />
              {docName && (
                <p className="muted" style={{ fontSize: "13px", marginTop: "6px" }}>
                  Loaded: {docName} ({docText.length} characters)
                </p>
              )}
            </div>
          )}

          {/* Optional Checkbox to Also Add Marks */}
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              marginBottom: "14px",
              cursor: "pointer",
              fontSize: "14px",
            }}
          >
            <input
              type="checkbox"
              checked={alsoAddMark}
              onChange={(e) => setAlsoAddMark(e.target.checked)}
              style={{ accentColor: "var(--accent)" }}
            />
            <span>Also add marks for this paper to Marks Tracker</span>
          </label>

          {alsoAddMark && (
            <div className="grid-4" style={{ marginBottom: "14px" }}>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>Subject</label>
                <input
                  type="text"
                  className="input"
                  value={aSubject}
                  onChange={(e) => setASubject(e.target.value)}
                />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>Test</label>
                <input
                  type="text"
                  className="input"
                  value={aExam}
                  onChange={(e) => setAExam(e.target.value)}
                />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>Got</label>
                <input
                  type="number"
                  className="input"
                  value={aGot}
                  onChange={(e) => setAGot(e.target.value)}
                />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>Total</label>
                <input
                  type="number"
                  className="input"
                  value={aTotal}
                  onChange={(e) => setATotal(e.target.value)}
                />
              </div>
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? "Analyzing Knowledge Gaps..." : "Analyze Gaps"}
          </button>
        </form>
      </div>

      {/* SECTION 3: ANALYSIS RESULTS */}
      {result && (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }} className="fade-in">
          <div className="grid-4">
            <div className="stat-box">
              <div className="stat-value">{result.overallScore}%</div>
              <div className="stat-label">Overall Score</div>
            </div>
            <div className="stat-box">
              <div className="stat-value" style={{ textTransform: "capitalize", fontSize: "24px" }}>
                {result.trend}
              </div>
              <div className="stat-label">Trend</div>
            </div>
            <div className="stat-box">
              <div className="stat-value">{result.strongAreas.length}</div>
              <div className="stat-label">Strong Areas</div>
            </div>
            <div className="stat-box">
              <div className="stat-value" style={{ color: "var(--red)" }}>
                {result.weakAreas.length}
              </div>
              <div className="stat-label">Weak Areas</div>
            </div>
          </div>

          <div
            className="card"
            style={{ background: "var(--accent-dim)", borderColor: "var(--accent-dim2)" }}
          >
            <strong style={{ color: "var(--accent)" }}>Diagnostic Insight: </strong>
            <span>{result.insight}</span>
          </div>

          <div className="chips-row">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setShowStrong((s) => !s)}
            >
              {showStrong ? "Hide Strong Areas" : "Show Strong Areas"}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setShowWeak((s) => !s)}
            >
              {showWeak ? "Hide Weak Areas" : "Show Weak Areas"}
            </button>
          </div>

          {showStrong && (
            <div className="card">
              <h3 style={{ fontSize: "20px", marginBottom: "12px", color: "var(--accent)" }}>
                Strong Areas
              </h3>
              {result.strongAreas.length === 0 ? (
                <p className="muted">No strong areas identified yet.</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {result.strongAreas.map((area, idx) => (
                    <div key={idx}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                        <strong>{area.topic}</strong>
                        <span className="badge badge-green">{area.score}%</span>
                      </div>
                      <div className="progress-track" style={{ marginBottom: "6px" }}>
                        <div className="progress-fill" style={{ width: `${area.score}%` }} />
                      </div>
                      <p className="muted" style={{ fontSize: "13px" }}>
                        {area.reason}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {showWeak && (
            <div className="card">
              <h3 style={{ fontSize: "20px", marginBottom: "12px", color: "var(--red)" }}>
                Weak Areas
              </h3>
              {result.weakAreas.length === 0 ? (
                <p className="muted">No weak areas flagged.</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {result.weakAreas.map((area, idx) => (
                    <div key={idx}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                        <strong>{area.topic}</strong>
                        <span className="badge badge-red">{area.score}%</span>
                      </div>
                      <div className="progress-track" style={{ marginBottom: "6px" }}>
                        <div
                          className="progress-fill"
                          style={{ width: `${area.score}%`, background: "var(--red)" }}
                        />
                      </div>
                      <p className="muted" style={{ fontSize: "13px" }}>
                        {area.reason}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {result.recommendations.length > 0 && (
            <div className="card">
              <h3 style={{ fontSize: "20px", marginBottom: "10px" }}>Recommendations</h3>
              <ul style={{ paddingLeft: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
                {result.recommendations.map((rec, idx) => (
                  <li key={idx}>{rec}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
