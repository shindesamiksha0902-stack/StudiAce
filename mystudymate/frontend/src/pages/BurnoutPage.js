import React, { useState } from "react";
import { useApp } from "../AppContext";
import { API } from "../api";

const MOODS = [
  { label: "Great", emoji: "😄" },
  { label: "Good", emoji: "🙂" },
  { label: "Okay", emoji: "😐" },
  { label: "Drained", emoji: "😩" },
  { label: "Overwhelmed", emoji: "😵" },
];

const BREAK_OPTIONS = [
  { key: "regular", label: "Regular breaks" },
  { key: "some", label: "Some breaks" },
  { key: "none", label: "No breaks" },
  { key: "too-many", label: "Too many distractions" },
];

const MEAL_OPTIONS = [
  { key: "great", label: "Balanced meals" },
  { key: "okay", label: "Okay" },
  { key: "skipped", label: "Skipped meals" },
  { key: "junk", label: "Mostly snacks/junk" },
];

const SYMPTOMS = [
  "headache",
  "eye strain",
  "brain fog",
  "trouble sleeping",
  "irritable/anxious",
  "feel numb",
  "procrastinating",
  "no symptoms today",
];

const FALLBACK_TIPS = [
  {
    icon: "💧",
    title: "Take a 10-Minute Reset",
    desc: "Step away from your desk, stretch, and drink a full glass of water.",
    tag: "Do now",
  },
  {
    icon: "🌙",
    title: "Protect Tonight's Sleep",
    desc: "Close study tabs 45 minutes before bed so your mind can unwind.",
    tag: "Tonight",
  },
  {
    icon: "🗓️",
    title: "Lighten One Commitment",
    desc: "Defer one non-urgent task this week to recover mental breathing room.",
    tag: "This week",
  },
  {
    icon: "⏱️",
    title: "Use 25/5 Study Blocks",
    desc: "Pair 25 minutes of focus with 5 minutes of real movement away from screens.",
    tag: "Habit",
  },
];

function getRiskMeta(score) {
  if (score <= 20) return { label: "Thriving", color: "var(--accent)" };
  if (score <= 40) return { label: "Healthy", color: "var(--accent2)" };
  if (score <= 60) return { label: "Tired", color: "var(--amber)" };
  if (score <= 80) return { label: "At Risk", color: "var(--amber)" };
  return { label: "Critical", color: "var(--red)" };
}

function getWorkMeta(workPct) {
  if (workPct < 40) return { label: "Under", color: "var(--blue)" };
  if (workPct <= 75) return { label: "Optimal", color: "var(--accent)" };
  return { label: "Over", color: "var(--red)" };
}

function tagBadgeClass(tag) {
  if (tag === "Do now") return "badge badge-red";
  if (tag === "Tonight") return "badge badge-amber";
  if (tag === "This week") return "badge badge-blue";
  return "badge badge-green";
}

export default function BurnoutPage() {
  const { burnoutHistory, saveCheckin } = useApp();

  const [step, setStep] = useState(1); // 1..5, or 6 = results
  const [studyHours, setStudyHours] = useState(6);
  const [sleepHours, setSleepHours] = useState(7);
  const [energy, setEnergy] = useState(6);
  const [focus, setFocus] = useState(6);
  const [mood, setMood] = useState("Okay");
  const [stress, setStress] = useState(5);
  const [breaks, setBreaks] = useState("some");
  const [meals, setMeals] = useState("okay");
  const [symptoms, setSymptoms] = useState(["no symptoms today"]);

  const [score, setScore] = useState(0);
  const [workPct, setWorkPct] = useState(50);
  const [tips, setTips] = useState(FALLBACK_TIPS);
  const [tipsLoading, setTipsLoading] = useState(false);

  function toggleSymptom(sym) {
    if (sym === "no symptoms today") {
      setSymptoms(["no symptoms today"]);
      return;
    }
    setSymptoms((prev) => {
      const cleaned = prev.filter((s) => s !== "no symptoms today");
      if (cleaned.includes(sym)) {
        const next = cleaned.filter((s) => s !== sym);
        return next.length === 0 ? ["no symptoms today"] : next;
      }
      return [...cleaned, sym];
    });
  }

  function computeScores() {
    let risk = 20;

    // Study & sleep balance
    if (studyHours > 9) risk += (studyHours - 9) * 5;
    if (sleepHours < 7) risk += (7 - sleepHours) * 8;
    else if (sleepHours >= 8) risk -= 5;

    // Energy, focus & stress
    risk += (10 - energy) * 2.5;
    risk += (10 - focus) * 2;
    risk += stress * 3;

    // Mood adjustment
    if (mood === "Great") risk -= 8;
    else if (mood === "Good") risk -= 4;
    else if (mood === "Drained") risk += 8;
    else if (mood === "Overwhelmed") risk += 15;

    // Breaks & meals
    if (breaks === "none") risk += 10;
    else if (breaks === "regular") risk -= 5;

    if (meals === "skipped") risk += 8;
    else if (meals === "junk") risk += 4;
    else if (meals === "great") risk -= 4;

    // Symptoms
    const activeSymptoms = symptoms.filter((s) => s !== "no symptoms today");
    risk += activeSymptoms.length * 4;

    const finalScore = Math.max(0, Math.min(100, Math.round(risk)));

    // Work-balance % based on study hours out of 10-hour capacity
    const finalWorkPct = Math.max(0, Math.min(100, Math.round((studyHours / 10) * 100)));

    return { finalScore, finalWorkPct };
  }

  async function handleFinishCheckin() {
    const { finalScore, finalWorkPct } = computeScores();
    setScore(finalScore);
    setWorkPct(finalWorkPct);
    setTips(FALLBACK_TIPS);
    setStep(6);

    const checkinPayload = {
      studyHours,
      sleepHours,
      energy,
      focus,
      mood,
      stress,
      breaks,
      meals,
      symptoms,
    };

    // Save locally immediately inside try/catch
    try {
      saveCheckin({
        ...checkinPayload,
        score: finalScore,
        workPct: finalWorkPct,
      });
    } catch (err) {}

    // Fetch AI recovery tips in the background without blocking results
    setTipsLoading(true);
    try {
      const data = await API.burnoutTips({
        checkin: checkinPayload,
        score: finalScore,
        workPct: finalWorkPct,
      });
      if (Array.isArray(data?.tips) && data.tips.length === 4) {
        setTips(data.tips);
      }
    } catch (err) {
      // Keep the 4 fallback tips if AI fails
    } finally {
      setTipsLoading(false);
    }
  }

  function handleReset() {
    setStep(1);
    setTips(FALLBACK_TIPS);
  }

  const riskMeta = getRiskMeta(score);
  const workMeta = getWorkMeta(workPct);
  const last7 = [...burnoutHistory].slice(0, 7).reverse();

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      {/* Check-in Steps (1 to 5) */}
      {step <= 5 && (
        <div className="card fade-in">
          <div className="section-header">
            <div>
              <span className="badge badge-green">Step {step} of 5</span>
              <h3 style={{ fontSize: "24px", marginTop: "6px" }}>Daily Burnout Check-In</h3>
            </div>
          </div>

          {step === 1 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
              <div className="field">
                <label>Study Hours Today: <strong>{studyHours} hrs</strong></label>
                <input
                  type="range"
                  min={0}
                  max={16}
                  value={studyHours}
                  onChange={(e) => setStudyHours(Number(e.target.value))}
                  className="slider"
                />
              </div>

              <div className="field">
                <label>Sleep Last Night: <strong>{sleepHours} hrs</strong></label>
                <input
                  type="range"
                  min={0}
                  max={12}
                  value={sleepHours}
                  onChange={(e) => setSleepHours(Number(e.target.value))}
                  className="slider"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
              <div className="field">
                <label>Energy Level (1-10): <strong>{energy}</strong></label>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={energy}
                  onChange={(e) => setEnergy(Number(e.target.value))}
                  className="slider"
                />
              </div>

              <div className="field">
                <label>Focus Level (1-10): <strong>{focus}</strong></label>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={focus}
                  onChange={(e) => setFocus(Number(e.target.value))}
                  className="slider"
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
              <div className="field">
                <label>Current Mood</label>
                <div className="grid-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))" }}>
                  {MOODS.map((m) => (
                    <div
                      key={m.label}
                      className="card card-hover"
                      style={{
                        textAlign: "center",
                        padding: "14px 10px",
                        borderColor: mood === m.label ? "var(--accent)" : "var(--border)",
                        background: mood === m.label ? "var(--accent-dim)" : "var(--bg3)",
                      }}
                      onClick={() => setMood(m.label)}
                    >
                      <div style={{ fontSize: "26px" }}>{m.emoji}</div>
                      <div style={{ fontSize: "13.5px", marginTop: "4px" }}>{m.label}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="field">
                <label>Stress Level (1-10): <strong>{stress}</strong></label>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={stress}
                  onChange={(e) => setStress(Number(e.target.value))}
                  className="slider"
                />
              </div>
            </div>
          )}

          {step === 4 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
              <div className="field">
                <label>Breaks Taken Today</label>
                <div className="chips-row">
                  {BREAK_OPTIONS.map((b) => (
                    <button
                      key={b.key}
                      type="button"
                      className={`chip ${breaks === b.key ? "selected" : ""}`}
                      onClick={() => setBreaks(b.key)}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label>Meals & Hydration</label>
                <div className="chips-row">
                  {MEAL_OPTIONS.map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      className={`chip ${meals === m.key ? "selected" : ""}`}
                      onClick={() => setMeals(m.key)}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="field">
              <label>Any Symptoms Today?</label>
              <div className="chips-row">
                {SYMPTOMS.map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    className={`chip ${symptoms.includes(sym) ? "selected" : ""}`}
                    onClick={() => toggleSymptom(sym)}
                  >
                    {sym}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step Navigation Buttons */}
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: "22px" }}>
            <button
              type="button"
              className="btn"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
            >
              ← Back
            </button>

            {step < 5 ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setStep((s) => s + 1)}
              >
                Next →
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleFinishCheckin}
              >
                See My Results
              </button>
            )}
          </div>
        </div>
      )}

      {/* Results View (step === 6) */}
      {step === 6 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }} className="fade-in">
          <div className="card">
            <div className="section-header" style={{ marginBottom: "14px" }}>
              <div>
                <h3 style={{ fontSize: "26px" }}>Burnout Assessment</h3>
                <p className="muted" style={{ fontSize: "13.5px" }}>
                  Saved for today ({new Date().toISOString().slice(0, 10)}).
                </p>
              </div>
              <button type="button" className="btn btn-sm" onClick={handleReset}>
                Check Again
              </button>
            </div>

            <div className="grid-2">
              {/* Burnout Risk */}
              <div style={{ background: "var(--bg3)", padding: "16px", borderRadius: "var(--radius-sm)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                  <span className="muted">Burnout Risk</span>
                  <strong style={{ color: riskMeta.color }}>
                    {score}% ({riskMeta.label})
                  </strong>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${score}%`, background: riskMeta.color }}
                  />
                </div>
              </div>

              {/* Work-Balance Meter */}
              <div style={{ background: "var(--bg3)", padding: "16px", borderRadius: "var(--radius-sm)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                  <span className="muted">Work-Balance Meter</span>
                  <strong style={{ color: workMeta.color }}>
                    {workPct}% ({workMeta.label})
                  </strong>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${workPct}%`, background: workMeta.color }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 6-Vitals Grid */}
          <div className="grid-3">
            <div className="stat-box">
              <div className="stat-value">{studyHours}h</div>
              <div className="stat-label">Study Hours</div>
            </div>
            <div className="stat-box">
              <div className="stat-value">{sleepHours}h</div>
              <div className="stat-label">Sleep</div>
            </div>
            <div className="stat-box">
              <div className="stat-value">{energy}/10</div>
              <div className="stat-label">Energy</div>
            </div>
            <div className="stat-box">
              <div className="stat-value">{focus}/10</div>
              <div className="stat-label">Focus</div>
            </div>
            <div className="stat-box">
              <div className="stat-value">{stress}/10</div>
              <div className="stat-label">Stress</div>
            </div>
            <div className="stat-box">
              <div className="stat-value" style={{ fontSize: "24px" }}>{mood}</div>
              <div className="stat-label">Mood</div>
            </div>
          </div>

          {/* 7-Day Trend Bar Chart */}
          {last7.length > 0 && (
            <div className="card">
              <h3 style={{ fontSize: "20px", marginBottom: "14px" }}>7-Day Burnout Trend</h3>
              <div style={{ display: "flex", alignItems: "flex-end", gap: "12px", height: "140px", paddingTop: "10px" }}>
                {last7.map((item) => {
                  const meta = getRiskMeta(item.score || 0);
                  return (
                    <div
                      key={item.date}
                      style={{
                        flex: 1,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "6px",
                        height: "100%",
                        justifyContent: "flex-end",
                      }}
                    >
                      <span className="muted" style={{ fontSize: "12px" }}>
                        {item.score}%
                      </span>
                      <div
                        style={{
                          width: "100%",
                          maxWidth: "36px",
                          height: `${Math.max(12, item.score || 0)}%`,
                          background: meta.color,
                          borderRadius: "6px 6px 0 0",
                        }}
                      />
                      <span className="subtle" style={{ fontSize: "11px" }}>
                        {item.date.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Recovery Plan */}
          <div className="card">
            <div className="section-header" style={{ marginBottom: "12px" }}>
              <h3 style={{ fontSize: "20px" }}>Recovery Plan</h3>
              {tipsLoading && (
                <span className="muted" style={{ fontSize: "13px" }}>
                  Personalizing tips with AI...
                </span>
              )}
            </div>
            <div className="grid-2">
              {tips.map((tip, idx) => (
                <div
                  key={idx}
                  style={{
                    background: "var(--bg3)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-sm)",
                    padding: "14px",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                    <span style={{ fontSize: "22px" }}>{tip.icon || "🌿"}</span>
                    <span className={tagBadgeClass(tip.tag)}>{tip.tag}</span>
                  </div>
                  <div style={{ fontWeight: 600, marginBottom: "4px" }}>{tip.title}</div>
                  <p className="muted" style={{ fontSize: "13.5px" }}>
                    {tip.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
