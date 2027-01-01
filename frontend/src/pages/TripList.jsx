import { useState } from "react";
import PlacePicker from "../PlacePicker.jsx";
import { Badge, Status, card, field, go, primary, secondary, useApi, when } from "../ui.jsx";

const API = import.meta.env.VITE_API_URL;
const BADGES = { perfect: ["🟢 Perfect Match", "🎯 This rider is heading to your destination."],
  near: ["🟡 Near Your Route", "✨ Your route is covered! This ride passes near your destination."],
  same: ["🔵 Same Destination", "This ride ends where you're going and passes your pickup."] };
const TIMES = { any: [0, 24], morning: [5, 12], afternoon: [12, 17], evening: [17, 21], night: [21, 5] };

function inTime(value, key) {
  const h = new Date(value).getHours(), [a, b] = TIMES[key];
  return a < b ? h >= a && h < b : h >= a || h < b;
}

export default function TripList({ token }) {
  const { data: trips, message, setMessage } = useApi(token, "/trips");
  const { data: me, send } = useApi(token, "/trips/gender");
  const [from, setFrom] = useState(null);
  const [to, setTo] = useState(null);
  const [swaps, setSwaps] = useState(0);
  const [matches, setMatches] = useState(null);
  const [f, setF] = useState({ date: "", time: "any", price: "", seats: 1, female: false });
  const set = (key) => (e) => setF({ ...f, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const clear = () => { setMatches(null); sessionStorage.removeItem("leg"); };

  async function find() {
    if (!from || !to) return setMessage("Pick both places first");
    const leg = { from_lat: from.lat, from_lon: from.lon, to_lat: to.lat, to_lon: to.lon };
    const r = await fetch(`${API}/maps/match?${new URLSearchParams(leg)}`,
      { headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
    if (!r?.ok) return setMessage("Search failed. Try again.");
    const found = await r.json();
    sessionStorage.setItem("leg", JSON.stringify({ ...leg, place: from.name.slice(0, 200), ids: found.map((m) => m.id) }));
    setMatches(Object.fromEntries(found.map((m) => [m.id, m])));
    setMessage("");
  }

  const shown = trips?.filter((t) =>
    (!matches || matches[t.id]) &&
    (!f.date || new Date(t.departs_at).toLocaleDateString("en-CA") === f.date) &&
    inTime(matches?.[t.id]?.eta || t.departs_at, f.time) &&
    (!f.price || t.share <= Number(f.price)) &&
    t.seats_left >= (Number(f.seats) > 1 ? Number(f.seats) : 0) &&
    (!f.female || t.women_only));

  return (
    <>
      <header>
        <h1 className="font-headline text-headline-md">Same Plans? Share the Ride.</h1>
        <p className="text-body-md">Find your campus crew. Share the ride. Split the fare.</p>
      </header>
      <section className={card}>
        <div className="grid gap-gutter-sm lg:grid-cols-[1fr_auto_1fr] items-start">
          <div><p className="text-label-md">📍 Where are you starting?</p>
            <PlacePicker key={`a${swaps}`} token={token} label="Starting from campus" locate initial={from} onPick={(p) => { setFrom(p); clear(); }} /></div>
          <button type="button" aria-label="Swap places" className={secondary} onClick={() => { setFrom(to); setTo(from); setSwaps(swaps + 1); clear(); }}>⇅</button>
          <div><p className="text-label-md">🏁 Where to, bestie?</p>
            <PlacePicker key={`b${swaps}`} token={token} label="Enter your destination" initial={to} onPick={(p) => { setTo(p); clear(); }} /></div>
        </div>
        <div className="grid grid-cols-2 gap-gutter-sm">
          <label className="text-label-md">📅 When are we rolling?<input type="date" className={field} value={f.date} onChange={set("date")} /></label>
          <label className="text-label-md">Time<select className={field} value={f.time} onChange={set("time")}>
            <option value="any">Any time</option><option value="morning">Morning</option><option value="afternoon">Afternoon</option>
            <option value="evening">Evening</option><option value="night">Night</option></select></label>
          <label className="text-label-md">Max price (₹)<input type="number" min="1" className={field} value={f.price} onChange={set("price")} /></label>
          <label className="text-label-md">Seats needed<input type="number" min="1" max="5" className={field} value={f.seats} onChange={set("seats")} /></label>
        </div>
        <label className="text-label-md flex items-center gap-gutter-sm"><input type="checkbox" checked={f.female} onChange={set("female")} />Female-only rides</label>
        <label className="text-label-md">Your gender (optional)<select className={field} value={me?.gender || "unspecified"}
          onChange={(e) => send("/trips/gender", "Saved", { gender: e.target.value })}>
          <option value="unspecified">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option></select></label>
        <button className={primary} onClick={find}>Find My Crew →</button>
        {matches && <button className="text-label-md underline" onClick={clear}>Show all rides</button>}
      </section>
      <Status message={message} />
      {!trips && !message && <p>Loading rides...</p>}
      {shown?.length === 0 && <p className={card}>No rides on your route yet!</p>}
      <div className="grid gap-gutter-md md:grid-cols-2 lg:grid-cols-3 items-start">
        {shown?.map((t) => {
          const m = matches?.[t.id];
          const together = trips.filter((x) => x.id !== t.id && x.destination === t.destination).length;
          return (
            <article key={t.id} className={card}>
              <div className="flex flex-wrap gap-gutter-xs">
                {m && <Badge>{BADGES[m.badge][0]}</Badge>}
                <Badge>{t.seats_left > 0 ? "Open" : "Full"}</Badge>
                {t.seats_left > 0 && t.seats_left <= 2 && <Badge>🔥 Almost Full</Badge>}
                {t.women_only && <Badge>Female-only</Badge>}
              </div>
              <h2 className="font-title text-title-md">📍 {t.origin} → {t.destination}</h2>
              <p>🕒 {when(t.departs_at)}</p>
              <p>👤 Posted by {t.host}{t.verified && " · Campus Verified"}</p>
              <p>💰 ₹{t.share}/person now</p>
              <p>🪑 {t.seats_left} seats left</p>
              <p>👥 {t.riders.length} booked: {t.female} female, {t.male} male{t.riders.length > t.female + t.male && `, ${t.riders.length - t.female - t.male} not stated`}</p>
              {together > 0 && <p>🤝 Ride Together: {together} more to this destination</p>}
              {m && <p>{BADGES[m.badge][1]}</p>}
              <button className={primary} onClick={() => go(`trip/${t.id}`)}>View Ride Details →</button>
            </article>
          );
        })}
      </div>
    </>
  );
}
