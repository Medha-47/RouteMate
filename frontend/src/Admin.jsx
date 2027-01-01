import { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL;

export default function Admin({ token }) {
  const [data, setData] = useState(null);
  const [message, setMessage] = useState("");
  const headers = { Authorization: `Bearer ${token}` };

  function load() {
    fetch(`${API}/admin`, { headers })
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then(setData)
      .catch(() => setMessage("Could not load reports"));
  }
  useEffect(load, []);

  async function act(path) {
    const r = await fetch(`${API}/admin/${path}`, { method: "POST", headers });
    setMessage(r.ok ? "Done" : "Action failed");
    load();
  }

  return (
    <>
      <h2>Admin</h2>
      <button onClick={load}>Refresh reports</button>
      <p>{message}</p>
      {data?.reports.length === 0 && <p>No open reports.</p>}
      {data?.reports.map((r) => (
        <article key={r.id}>
          <p>{r.route}, posted by {r.owner}: {r.reason}</p>
          <button onClick={() => act(`trips/${r.trip_id}/cancel`)}>Cancel trip</button>
          <button onClick={() => act(`users/${r.owner_id}/block`)}>Block user</button>
        </article>
      ))}
      {data?.blocked.map((u) => (
        <p key={u.id}>{u.name} is blocked <button onClick={() => act(`users/${u.id}/unblock`)}>Unblock</button></p>
      ))}
    </>
  );
}
