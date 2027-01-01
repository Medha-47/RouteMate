import PasswordInput from "./PasswordInput.jsx";
import { useState } from "react";

const API = import.meta.env.VITE_API_URL;
const field = "w-full min-h-[48px] rounded border-light-outline-variant bg-white focus:border-light-primary focus:ring-light-primary";
const button = "w-full min-h-[52px] rounded bg-light-primary text-light-on-primary text-label-lg disabled:opacity-50";

const labels = { email: "email", code: "6-digit code", name: "full name (2+ characters)", year: "year", college: "college name", section: "section", roll_no: "roll number", password: "password (8+ characters)" };

export default function Signup({ onBack }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function call(path, body) {
    setBusy(true);
    setMessage("Please wait...");
    try {
      const r = await fetch(`${API}/auth/signup/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await r.json();
      if (r.ok) return data;
      setMessage(typeof data.detail === "string" ? data.detail
        : `Please check: ${(data.detail || []).map((d) => labels[d.loc.at(-1)] || d.loc.at(-1)).join(", ") || "your details"}`);
    } catch {
      setMessage("Cannot reach the server");
    } finally {
      setBusy(false);
    }
  }

  async function sendCode(e) {
    e?.preventDefault();
    if (await call("start", { email })) {
      setSent(true);
      setMessage("Code sent. Check your inbox and Junk folder.");
    }
  }

  async function finish(e) {
    e.preventDefault();
    const { confirm, consent, ...form } = Object.fromEntries(new FormData(e.target));
    if (form.password !== confirm) return setMessage("Passwords do not match");
    const data = await call("finish", { ...form, email, year: Number(form.year), consent: consent === "on" });
    if (data) {
      localStorage.setItem("token", data.token);
      window.location.reload();
    }
  }

  return (
    <main className="login w-full max-w-md mx-auto p-page-margin flex flex-col gap-gutter-md">
      <button type="button" onClick={onBack} className="self-start min-h-[40px] px-gutter-md rounded bg-light-primary text-light-on-primary text-label-md">← Back to Sign In</button>
      <h1 className="font-headline text-headline-lg">Create account</h1>
      {!sent ? (
        <form onSubmit={sendCode} className="flex flex-col gap-gutter-md">
          <input type="email" aria-label="Email" placeholder="College or Gmail address" className={field}
            value={email} onChange={(e) => setEmail(e.target.value)} required />
          <button className={button} disabled={busy}>Send code</button>
        </form>
      ) : (
        <form onSubmit={finish} className="flex flex-col gap-gutter-md">
          <p className="text-body-md">Code sent to {email}</p>
          <input name="code" pattern="[0-9]{6}" inputMode="numeric" maxLength="6" placeholder="6-digit code" aria-label="Code" className={field} required />
          <input name="name" minLength="2" maxLength="60" placeholder="Full name" aria-label="Full name" className={field} required />
          <select name="year" aria-label="Year" className={field} defaultValue="" required>
            <option value="" disabled>Year of study</option>
            {[1, 2, 3, 4, 5].map((y) => <option key={y} value={y}>Year {y}</option>)}
          </select>
          <select name="gender" aria-label="Gender" className={field} defaultValue="" required>
            <option value="" disabled>Gender</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option>
          </select>
          <input name="college" placeholder="College name" aria-label="College name" minLength="2" maxLength="100" className={field} required />
          <input name="section" maxLength="10" placeholder="Section" aria-label="Section" className={field} required />
          <input name="roll_no" minLength="2" maxLength="30" placeholder="Roll number" aria-label="Roll number" className={field} required />
          <PasswordInput name="password" minLength="8" autoComplete="new-password" placeholder="Password (8+ characters)" aria-label="Password" className={field} required />
          <PasswordInput name="confirm" autoComplete="new-password" placeholder="Confirm password" aria-label="Confirm password" className={field} required />
          <label className="flex gap-gutter-sm text-body-md">
            <input name="consent" type="checkbox" required />
            I agree to Route Mate storing these details. My name is shown to other riders.
          </label>
          <button className={button} disabled={busy}>Create account</button>
          <button type="button" disabled={busy} onClick={sendCode} className="underline text-label-md">Send a new code</button>
        </form>
      )}
      <p role="status" className="text-center text-body-md">{message}</p>
    </main>
  );
}
