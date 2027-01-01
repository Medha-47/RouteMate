import { useState } from "react";
import { card, field, primary, secondary } from "./ui.jsx";

const REASONS = ["Fake or misleading ride details", "Inappropriate behaviour", "Suspicious or unsafe activity",
  "Incorrect pickup or destination", "Spam or duplicate ride", "Other"];

export default function ReportDialog({ token, tripId, onClose }) {
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await fetch(`${import.meta.env.VITE_API_URL}/trips/${tripId}/report`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(e.target))),
      });
      if (r.ok) setDone(true);
      else {
        const { detail } = await r.json();
        setError(typeof detail === "string" ? detail : "Could not submit. Check your details.");
      }
    } catch {
      setError("Cannot reach the server. Try again.");
    }
    setBusy(false);
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Report this ride" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-gutter-md">
      <div className={`${card} max-w-md max-h-[90vh] overflow-y-auto`}>
        {done ? (
          <>
            <h2 className="font-title text-title-md">✓ Report submitted</h2>
            <p>Thanks for helping keep RouteMate safe. Our team will review this report.</p>
            <button className={primary} onClick={onClose}>Done</button>
          </>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-gutter-sm">
            <h2 className="font-title text-title-md">🚩 Report this ride</h2>
            <fieldset className="flex flex-col gap-gutter-sm">
              <legend className="mb-2">What's the issue with this ride?</legend>
              {REASONS.map((reason) => (
                <label key={reason} className="flex items-center gap-gutter-sm text-body-md">
                  <input type="radio" name="reason" value={reason} required />{reason}
                </label>
              ))}
            </fieldset>
            <label className="text-label-md">Additional details (optional)
              <textarea name="details" maxLength="500" rows="3" className={field} placeholder="Tell us a little more about the issue..." />
            </label>
            {error && <p role="alert" className="text-label-md">{error}</p>}
            <div className="grid grid-cols-2 gap-gutter-sm">
              <button type="button" className={secondary} onClick={onClose}>Cancel</button>
              <button className={primary} disabled={busy}>{busy ? "Sending..." : "Submit Report →"}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
