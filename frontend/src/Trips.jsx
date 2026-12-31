import { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL;

export default function Trips({ token }) {
  const [trips, setTrips] = useState(null);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  function load() {
    fetch(`${API}/trips`, { headers })
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then(setTrips)
      .catch(() => setMessage("Could not load trips"));
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, []);

  async function send(path, body) {
    const r = await fetch(`${API}${path}`, {
      method: "POST", headers, body: body && JSON.stringify(body),
    });
    const data = await r.json();
    setMessage(r.ok ? "Done" : typeof data.detail === "string" ? data.detail : "Check your values");
    load();
    return r.ok;
  }

  async function post(e) {
    e.preventDefault();
    const form = e.target;
    const data = Object.fromEntries(new FormData(form));
    data.departs_at = new Date(data.departs_at).toISOString();
    if (await send("/trips", data)) form.reset();
  }

  const shown = trips?.filter((t) =>
    t.destination.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <>
      <h2>Post a trip</h2>
      <form onSubmit={post}>
        <input name="origin" placeholder="From" minLength="2" required />
        <input name="destination" placeholder="To" minLength="2" required />
        <input name="departs_at" type="datetime-local" required />
        <input name="seats" type="number" min="2" max="6" placeholder="Total seats, including you" required />
        <input name="fare" type="number" min="1" placeholder="Total cab fare (₹)" required />
        <button>Post trip</button>
      </form>
      <p>{message}</p>
      <h2>Upcoming trips</h2>
      <input placeholder="Search destination" value={search} onChange={(e) => setSearch(e.target.value)} />
      {shown?.length === 0 && <p>No matching trips. Post one.</p>}
      {shown?.map((t) => (
        <article key={t.id}>
          <h3>{t.origin} → {t.destination}</h3>
          <p>{new Date(t.departs_at).toLocaleString()}</p>
          <p>{t.seats_left} seats left · ₹{t.share} per rider now</p>
          <p>Riders: {t.riders.join(", ")}</p>
          {t.joined ? (
            <button onClick={() => send(`/trips/${t.id}/cancel`)}>Cancel my seat</button>
          ) : (
            <button disabled={t.seats_left <= 0} onClick={() => send(`/trips/${t.id}/join`)}>
              {t.seats_left > 0 ? "Join" : "Trip full"}
            </button>
          )}
        </article>
      ))}
    </>
  );
}
