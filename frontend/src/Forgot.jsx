import PasswordInput from "./PasswordInput.jsx";
import { useState } from "react";

const field = "w-full min-h-[48px] rounded border-light-outline-variant bg-white";
const button = "min-h-[52px] rounded bg-light-primary text-light-on-primary text-label-lg";

export default function Forgot({ onBack }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(e) {
    e.preventDefault();
    const { code, password } = Object.fromEntries(new FormData(e.target));
    setMessage("Please wait...");
    const r = await fetch(`${import.meta.env.VITE_API_URL}/auth/signup/reset/${sent ? "finish" : "start"}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, code, password }),
    }).catch(() => null);
    const data = r ? await r.json() : {};
    if (!r?.ok) return setMessage(typeof data.detail === "string" ? data.detail : "Could not complete. Check your details.");
    setMessage(sent ? "Password changed. Go back and sign in." : "Code sent. Check your inbox and Junk folder.");
    setSent(true);
  }

  return (
    <main className="login w-full max-w-md mx-auto p-page-margin flex flex-col gap-gutter-md">
      <button type="button" onClick={onBack} className="self-start underline text-label-md">Back to sign in</button>
      <h1 className="font-headline text-headline-lg">Reset password</h1>
      <form onSubmit={submit} className="flex flex-col gap-gutter-md">
        <input type="email" placeholder="Your account email" aria-label="Email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} required />
        {sent && (
          <>
            <input name="code" maxLength="6" inputMode="numeric" placeholder="6-digit code" aria-label="Code" className={field} required />
            <PasswordInput name="password" minLength="8" placeholder="New password (8+ characters)" aria-label="New password" className={field} required />
          </>
        )}
        <button className={button}>{sent ? "Change password" : "Send code"}</button>
      </form>
      <p role="status" className="text-center text-body-md">{message}</p>
    </main>
  );
}
