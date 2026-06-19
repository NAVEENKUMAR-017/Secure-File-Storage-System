import { useEffect, useState } from "react";
import AuthScreen from "./AuthScreen";
import Dashboard from "./Dashboard";
import "./index.css";

const STORAGE_KEY = "securevault_session";

export default function App() {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        setSession(JSON.parse(stored));
      } catch {
        sessionStorage.removeItem(STORAGE_KEY);
      }
    }
    setReady(true);
  }, []);

  const handleAuthenticated = (token, user) => {
    const next = { token, user };
    setSession(next);
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const handleLogout = () => {
    setSession(null);
    sessionStorage.removeItem(STORAGE_KEY);
  };

  if (!ready) return null;

  return session ? (
    <Dashboard token={session.token} user={session.user} onLogout={handleLogout} />
  ) : (
    <AuthScreen onAuthenticated={handleAuthenticated} />
  );
}
