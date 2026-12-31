import { useEffect, useState } from "react";

export default function App() {
  const [status, setStatus] = useState("Connecting...");

  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/health`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((d) => setStatus(`Backend ${d.status}, database ${d.database}`))
      .catch(() => setStatus("Cannot reach backend"));
  }, []);

  return (
    <main>
      <h1>Route Mate</h1>
      <p>{status}</p>
    </main>
  );
}
