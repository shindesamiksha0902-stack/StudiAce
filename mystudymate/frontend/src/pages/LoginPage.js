import React, { useState } from "react";
import { useApp, APP_NAME, APP_TAGLINE } from "../AppContext";

const USERS_KEY = "msm_users";

const FEATURE_PILLS = [
  "📝 Notion-Style Notes",
  "🤖 AI Study Buddy",
  "🎯 Exam Strategist",
  "📄 Question Paper Generator",
  "📊 Knowledge Gap Tracker",
  "🌿 Burnout Check-In",
];

const YEARS = [
  "High School",
  "1st Year",
  "2nd Year",
  "3rd Year",
  "4th Year",
  "Postgraduate",
  "Other",
];

// Safely read all registered user accounts from localStorage
function getStoredUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (err) {
    return {};
  }
}

export default function LoginPage() {
  const { login } = useApp();
  const [tab, setTab] = useState("signin"); // "signin" | "signup"
  const [error, setError] = useState("");

  // Sign In form state
  const [siEmail, setSiEmail] = useState("");
  const [siPassword, setSiPassword] = useState("");

  // Create Account form state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [college, setCollege] = useState("");
  const [year, setYear] = useState("1st Year");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  function switchTab(nextTab) {
    setTab(nextTab);
    setError("");
  }

  function handleSignIn(e) {
    e.preventDefault();
    setError("");

    const cleanEmail = siEmail.trim().toLowerCase();
    if (!cleanEmail) {
      setError("Please enter your email address.");
      return;
    }
    if (!siPassword) {
      setError("Please enter your password.");
      return;
    }

    const users = getStoredUsers();
    const account = users[cleanEmail];
    if (!account) {
      setError("No account found");
      return;
    }
    if (account.password !== siPassword) {
      setError("Wrong password");
      return;
    }

    // Log in without exposing password in session state
    const { password: _removed, ...sessionUser } = account;
    login(sessionUser);
  }

  function handleSignUp(e) {
    e.preventDefault();
    setError("");

    const cleanFirst = firstName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanFirst) {
      setError("First name is required.");
      return;
    }
    if (!cleanEmail) {
      setError("Email is required.");
      return;
    }
    if (!cleanEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    const users = getStoredUsers();
    if (users[cleanEmail]) {
      setError("This email is already registered.");
      return;
    }

    const newAccount = {
      firstName: cleanFirst,
      lastName: lastName.trim(),
      email: cleanEmail,
      college: college.trim(),
      year,
      password,
      createdAt: new Date().toISOString(),
    };

    try {
      users[cleanEmail] = newAccount;
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
    } catch (err) {
      setError("Could not save account to browser storage.");
      return;
    }

    // Auto-login immediately after creating account
    const { password: _removed, ...sessionUser } = newAccount;
    login(sessionUser);
  }

  return (
    <div className="auth-wrap">
      {/* Left Branding Panel */}
      <div className="auth-brand">
        <div className="auth-logo">🎓</div>
        <h1>{APP_NAME}</h1>
        <p>{APP_TAGLINE}. Organize your notes, practice with AI papers, track gaps, and protect your study energy.</p>
        <div className="pill-list">
          {FEATURE_PILLS.map((pill) => (
            <span key={pill} className="feature-pill">
              {pill}
            </span>
          ))}
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="auth-panel">
        <div className="auth-card fade-in">
          <div className="tabs">
            <button
              type="button"
              className={`tab-btn ${tab === "signin" ? "active" : ""}`}
              onClick={() => switchTab("signin")}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === "signup" ? "active" : ""}`}
              onClick={() => switchTab("signup")}
            >
              Create Account
            </button>
          </div>

          {error && <div className="error-box">{error}</div>}

          {tab === "signin" ? (
            <form onSubmit={handleSignIn}>
              <div className="field">
                <label htmlFor="si-email">Email</label>
                <input
                  id="si-email"
                  type="email"
                  className="input"
                  placeholder="you@university.edu"
                  value={siEmail}
                  onChange={(e) => setSiEmail(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="si-password">Password</label>
                <input
                  id="si-password"
                  type="password"
                  className="input"
                  placeholder="Enter your password"
                  value={siPassword}
                  onChange={(e) => setSiPassword(e.target.value)}
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: "100%", marginTop: "6px" }}
              >
                Sign In
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignUp}>
              <div className="grid-2" style={{ gap: "12px" }}>
                <div className="field">
                  <label htmlFor="su-first">First Name *</label>
                  <input
                    id="su-first"
                    type="text"
                    className="input"
                    placeholder="Alex"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="su-last">Last Name</label>
                  <input
                    id="su-last"
                    type="text"
                    className="input"
                    placeholder="Rivera"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="su-email">Email *</label>
                <input
                  id="su-email"
                  type="email"
                  className="input"
                  placeholder="you@university.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="grid-2" style={{ gap: "12px" }}>
                <div className="field">
                  <label htmlFor="su-college">College / School</label>
                  <input
                    id="su-college"
                    type="text"
                    className="input"
                    placeholder="State University"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="su-year">Year of Study</label>
                  <select
                    id="su-year"
                    className="select"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                  >
                    {YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <label htmlFor="su-pass">Password (min 6 chars) *</label>
                <input
                  id="su-pass"
                  type="password"
                  className="input"
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="su-confirm">Confirm Password *</label>
                <input
                  id="su-confirm"
                  type="password"
                  className="input"
                  placeholder="Repeat password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: "100%", marginTop: "6px" }}
              >
                Create Account
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
