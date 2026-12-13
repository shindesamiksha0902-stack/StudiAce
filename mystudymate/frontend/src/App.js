import React, { useEffect } from "react";
import { AppProvider, useApp, APP_NAME, APP_TAGLINE } from "./AppContext";
import LoginPage from "./pages/LoginPage";
import AppShell from "./components/AppShell";

// Inner component decides between login screen and main app shell
function AppContent() {
  const { user } = useApp();

  useEffect(() => {
    document.title = `${APP_NAME} — ${APP_TAGLINE}`;
  }, []);

  if (!user) {
    return <LoginPage />;
  }

  return <AppShell />;
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
