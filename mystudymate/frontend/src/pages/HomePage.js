import React from "react";
import { useApp, APP_NAME } from "../AppContext";

const MODULES = [
  {
    key: "notes",
    icon: "📝",
    title: "Notes",
    desc: "Organize folders, subjects, and rich formatted study notes.",
  },
  {
    key: "buddy",
    icon: "🤖",
    title: "Study Buddy",
    desc: "Chat with an AI tutor that reads directly from your notes.",
  },
  {
    key: "exam",
    icon: "🎯",
    title: "Exam Strategy",
    desc: "Generate prioritized subject hours and a day-by-day study plan.",
  },
  {
    key: "qp",
    icon: "📄",
    title: "Question Papers",
    desc: "Build custom practice tests from selected notes and get instant grading.",
  },
  {
    key: "gaps",
    icon: "📊",
    title: "Knowledge Gaps",
    desc: "Track test marks over time and diagnose weak topics with AI.",
  },
  {
    key: "burnout",
    icon: "🌿",
    title: "Burnout Check",
    desc: "Monitor sleep, focus, and stress with personalized recovery tips.",
  },
];

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function HomePage({ onNav }) {
  const { user, stats } = useApp();
  const firstName = user?.firstName || "Student";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Greeting Banner */}
      <div className="card">
        <h1 style={{ fontSize: "32px", marginBottom: "6px" }}>
          {getGreeting()}, {firstName} 👋
        </h1>
        <p className="muted">
          Welcome back to {APP_NAME}. Pick a tool below or continue building your study library.
        </p>
      </div>

      {/* Stat Boxes */}
      <div className="grid-3">
        <div className="stat-box">
          <div className="stat-value">{stats.folders}</div>
          <div className="stat-label">Folders</div>
        </div>
        <div className="stat-box">
          <div className="stat-value">{stats.subjects}</div>
          <div className="stat-label">Subjects</div>
        </div>
        <div className="stat-box">
          <div className="stat-value">{stats.notes}</div>
          <div className="stat-label">Notes</div>
        </div>
      </div>

      {/* 6 Clickable Module Cards */}
      <div>
        <h3 style={{ fontSize: "20px", marginBottom: "14px" }}>Study Modules</h3>
        <div className="grid-3">
          {MODULES.map((mod) => (
            <div
              key={mod.key}
              className="card card-hover"
              onClick={() => onNav && onNav(mod.key)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" && onNav) onNav(mod.key);
              }}
            >
              <div className="module-icon">{mod.icon}</div>
              <div className="module-title">{mod.title}</div>
              <p className="muted" style={{ fontSize: "13.5px" }}>
                {mod.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
