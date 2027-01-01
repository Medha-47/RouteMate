import { useEffect, useState } from "react";

// Pings the backend as the page opens and shows a banner while it wakes up.
export default function Wake() {
  const [state, setState] = useState("");

  useEffect(() => {
    const slow = setTimeout(() => setState("waking"), 2500);
    const done = (ok) => { clearTimeout(slow); setState(ok ? "" : "failed"); };
    fetch(`${import.meta.env.VITE_API_URL}/health`).then((r) => done(r.ok)).catch(() => done(false));
    return () => clearTimeout(slow);
  }, []);

  return state ? (
    <p role="status" className="fixed inset-x-3 top-3 z-50 mx-auto max-w-md rounded-md bg-light-primary text-light-on-primary p-3 text-center text-label-md shadow-lg">
      {state === "waking" ? "Waking up server, please wait ~30–60s..." : "Cannot reach the server. Please refresh in a minute."}
    </p>
  ) : null;
}
