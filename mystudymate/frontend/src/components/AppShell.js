import React, { useState } from "react";
import { useApp, APP_NAME, APP_TAGLINE } from "../AppContext";
import HomePage from "../pages/HomePage";
import NotesPage from "../pages/NotesPage";
import BuddyPage from "../pages/BuddyPage";
import ExamPage from "../pages/ExamPage";
import QPPage from "../pages/QPPage";
import GapsPage from "../pages/GapsPage";
import BurnoutPage from "../pages/BurnoutPage";

const NAV_ITEMS = [
  { key: "home", label: "Home", icon: "🏠" },
  { key: "notes", label: "Notes", icon: "📝" },
  { key: "buddy", label: "Study Buddy", icon: "🤖" },
  { key: "exam", label: "Exam Strategy", icon: "🎯" },
  { key: "qp", label: "Question Papers", icon: "📄" },
  { key: "gaps", label: "Knowledge Gaps", icon: "📊" },
  { key: "burnout", label: "Burnout Check", icon: "🌿" },
];

export default function AppShell() {
  const { user, logout } = useApp();
  const [page, setPage] = useState("home");

  const currentNav = NAV_ITEMS.find((item) => item.key === page) || NAV_ITEMS[0];
  const firstName = user?.firstName || "Student";
  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "Student";
  const initial = firstName.charAt(0).toUpperCase();

  function renderPage() {
    switch (page) {
      case "home":
        return <HomePage onNav={setPage} />;
      case "notes":
        return <NotesPage />;
      case "buddy":
        return <BuddyPage />;
      case "exam":
        return <ExamPage />;
      case "qp":
        return <QPPage />;
      case "gaps":
        return <GapsPage />;
      case "burnout":
        return <BurnoutPage />;
      default:
        return <HomePage onNav={setPage} />;
    }
  }

  return (
    <div className="shell">
      {/* Left Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-brand-title">
            <span>🎓</span>
            <span>{APP_NAME}</span>
          </div>
          <div className="sidebar-tagline">{APP_TAGLINE}</div>
        </div>

        {/* User Chip */}
        <div className="user-chip">
          <div className="user-avatar">{initial}</div>
          <div className="user-chip-info">
            <div className="user-chip-name">{fullName}</div>
            <div className="user-chip-sub">
              {user?.year || user?.college || user?.email || "Student"}
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="nav-list">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`nav-btn ${page === item.key ? "active" : ""}`}
              onClick={() => setPage(item.key)}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        {/* Sign Out */}
        <button
          type="button"
          className="btn btn-ghost"
          style={{ width: "100%", justifyContent: "flex-start", marginTop: "12px" }}
          onClick={logout}
        >
          <span>🚪</span>
          <span>Sign Out</span>
        </button>
      </aside>

      {/* Main Content Area */}
      <div className="main-area">
        <header className="topbar">
          <h2>
            {currentNav.icon} {currentNav.label}
          </h2>
          <span className="muted" style={{ fontSize: "13px" }}>
            {APP_NAME}
          </span>
        </header>

        <main className="page-content fade-in" key={page}>
          {renderPage()}
        </main>
      </div>
    </div>
  );
}
