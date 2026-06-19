import { useState } from "react";
import { api } from "./api";
import OtpInput from "./OtpInput";

const STAGES = { LOGIN: "login", SIGNUP: "signup", OTP: "otp" };

export default function AuthScreen({ onAuthenticated }) {
  const [stage, setStage] = useState(STAGES.LOGIN);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [otpError, setOtpError] = useState(false);
  const [otpKey, setOtpKey] = useState(0); // force-remount to clear on error

  const resetMessages = () => {
    setError(null);
    setInfo(null);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      await api.login(email, password);
      setStage(STAGES.OTP);
      setInfo("We sent a 6-digit code to your email.");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      await api.signup(email, password, name);
      setInfo("Account created. Please log in.");
      setStage(STAGES.LOGIN);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleOtpComplete = async (code) => {
    setOtpError(false);
    resetMessages();
    try {
      const data = await api.verifyOtp(email, code);
      onAuthenticated(data.token, data.user);
    } catch (err) {
      setError(err.message);
      setOtpError(true);
      setOtpKey((k) => k + 1);
    }
  };

  const handleResend = async () => {
    resetMessages();
    try {
      await api.resendOtp(email);
      setInfo("A new code has been sent.");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <ShieldMark />
          <span>SecureVault</span>
        </div>

        {stage === STAGES.LOGIN && (
          <form onSubmit={handleLogin} className="auth-form">
            <h1>Welcome back</h1>
            <p className="auth-sub">Log in to access your encrypted files.</p>

            <label htmlFor="email">Email</label>
            <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />

            <label htmlFor="password">Password</label>
            <input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />

            {error && <p className="auth-error">{error}</p>}
            {info && <p className="auth-info">{info}</p>}

            <button type="submit" className="auth-submit" disabled={loading}>
              {loading ? "Signing in…" : "Continue"}
            </button>

            <p className="auth-switch">
              Don't have an account?{" "}
              <button type="button" onClick={() => { setStage(STAGES.SIGNUP); resetMessages(); }}>
                Create one
              </button>
            </p>
          </form>
        )}

        {stage === STAGES.SIGNUP && (
          <form onSubmit={handleSignup} className="auth-form">
            <h1>Create your vault</h1>
            <p className="auth-sub">Every file you upload is encrypted with its own key.</p>

            <label htmlFor="name">Name</label>
            <input id="name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Naveenkumar" />

            <label htmlFor="signup-email">Email</label>
            <input id="signup-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />

            <label htmlFor="signup-password">Password</label>
            <input id="signup-password" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" />

            {error && <p className="auth-error">{error}</p>}

            <button type="submit" className="auth-submit" disabled={loading}>
              {loading ? "Creating…" : "Create account"}
            </button>

            <p className="auth-switch">
              Already have an account?{" "}
              <button type="button" onClick={() => { setStage(STAGES.LOGIN); resetMessages(); }}>
                Log in
              </button>
            </p>
          </form>
        )}

        {stage === STAGES.OTP && (
          <div className="auth-form">
            <h1>Check your email</h1>
            <p className="auth-sub">
              Enter the 6-digit code sent to <strong>{email}</strong>.
            </p>

            <OtpInput key={otpKey} length={6} onComplete={handleOtpComplete} error={otpError} />

            {error && <p className="auth-error">{error}</p>}
            {info && !error && <p className="auth-info">{info}</p>}

            <button type="button" className="auth-link" onClick={handleResend}>
              Didn't get a code? Resend
            </button>

            <p className="auth-switch">
              <button type="button" onClick={() => { setStage(STAGES.LOGIN); resetMessages(); }}>
                ← Back to login
              </button>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function ShieldMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <path d="M12 2L4 5V11C4 16 7 19.5 12 22C17 19.5 20 16 20 11V5L12 2Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M9 12L11.2 14.2L15.5 9.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
