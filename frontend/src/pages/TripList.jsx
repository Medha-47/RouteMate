import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import PlacePicker, { dot, tiles } from "../PlacePicker.jsx";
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

const EMPTY = { date: "", time: "any", price: "", seats: 1, female: false };
const ORDER = { perfect: 0, same: 1, near: 2 };
const saved = () => { try { return JSON.parse(sessionStorage.getItem("search")) || {}; } catch { return {}; } };

function Preview({ from, to }) {
  const box = useRef(null);
  useEffect(() => {
    const map = L.map(box.current, { scrollWheelZoom: false });
    tiles(map); dot(from, "#146c2e").addTo(map); dot(to).addTo(map);
    map.fitBounds([[from.lat, from.lon], [to.lat, to.lon]], { padding: [30, 30] });
    return () => map.remove();
  }, [from, to]);
  return <div ref={box} aria-label="Map of pickup and destination" className="h-40 w-full rounded-md isolate" />;
}

export default function TripList({ token }) {
  const { data: trips, message, setMessage } = useApi(token, "/trips");
  const { data: me, send } = useApi(token, "/trips/gender");
  const [from, setFrom] = useState(saved().from || null);
  const [to, setTo] = useState(saved().to || null);
  const [swaps, setSwaps] = useState(0);
  const [matches, setMatches] = useState(null);
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const [f, setF] = useState(saved().f || EMPTY);
  const set = (key) => (e) => setF({ ...f, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const clear = () => { setMatches(null); sessionStorage.removeItem("leg"); };
  const reset = () => { clear(); setFrom(null); setTo(null); setF(EMPTY); setSwaps(swaps + 1); };

  useEffect(() => { sessionStorage.setItem("search", JSON.stringify({ from, to, f })); }, [from, to, f]);
  useEffect(() => { if (from && to) find(); }, []);

  async function find() {
    if (!from || !to) return setMessage("Pick both places first");
    const leg = { from_lat: from.lat, from_lon: from.lon, to_lat: to.lat, to_lon: to.lon };
    setBusy(true);
    const r = await fetch(`${API}/maps/match?${new URLSearchParams(leg)}`,
      { headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
    setBusy(false);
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
    (Number(f.seats) === 1 || t.seats_left >= Number(f.seats)) &&
    (!f.female || t.women_only))
    .sort((a, b) => (ORDER[matches?.[a.id]?.badge] ?? 3) - (ORDER[matches?.[b.id]?.badge] ?? 3));

  return (
    <>
      <header className="text-center py-gutter-md">
        <h1 className="font-headline text-headline-md lg:text-4xl">Same Plans? Share the Ride. 🚗</h1>
        <p className="text-body-md">Find your campus crew, split the fare and make every journey better.</p>
      </header>
      <section className={`${card} lg:max-w-3xl mx-auto`}>
        <div className="grid gap-gutter-sm md:grid-cols-[1fr_auto_1fr] items-start">
          <PlacePicker key={`a${swaps}`} token={token} label="📍 Leaving from" placeholder="Search campus, hostel or location..." locate initial={from} onPick={(p) => { setFrom(p); clear(); }} />
          <button type="button" aria-label="Swap places" className={`${secondary} justify-self-center md:mt-5`} onClick={() => { setFrom(to); setTo(from); setSwaps(swaps + 1); clear(); }}>⇄</button>
          <PlacePicker key={`b${swaps}`} token={token} label="🏁 Heading to" placeholder="Where's the plan?" initial={to} onPick={(p) => { setTo(p); clear(); }} />
        </div>
        {from && to && <Preview from={from} to={to} />}
        <label className="text-label-md">📅 When are you heading out?<input type="date" className={field} value={f.date} onChange={set("date")} /></label>
        <div className="flex justify-between text-label-md underline">
          <button type="button" aria-expanded={more} onClick={() => setMore(!more)}>⚙ More filters</button>
          <button type="button" onClick={reset}>Clear filters</button>
        </div>
        {more && (
          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="text-label-md">Departure time<select className={field} value={f.time} onChange={set("time")}>
              <option value="any">Any time</option><option value="morning">Morning</option><option value="afternoon">Afternoon</option>
              <option value="evening">Evening</option><option value="night">Night</option></select></label>
            <label className="text-label-md">Your budget (₹ per person)<input type="number" min="1" list="budgets" placeholder="Any" className={field} value={f.price} onChange={set("price")} />
              <datalist id="budgets"><option value="100" /><option value="200" /><option value="300" /></datalist></label>
            <label className="text-label-md">How many riding?<select className={field} value={f.seats} onChange={set("seats")}>
              <option value="1">1</option><option value="2">2</option><option value="3">3</option></select></label>
            <label className="text-label-md">Your gender (optional)<select className={field} value={me?.gender || "unspecified"}
              onChange={(e) => send("/trips/gender", "Saved", { gender: e.target.value })}>
              <option value="unspecified">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option></select></label>
            <label className="text-label-md flex items-center gap-gutter-sm"><input type="checkbox" checked={f.female} onChange={set("female")} />Female-only rides</label>
          </div>
        )}
        <button className={`${primary} w-full`} disabled={busy} onClick={find}>{busy ? "Searching..." : "Find My Crew →"}</button>
        {matches && <button type="button" className="text-label-md underline" onClick={clear}>Show all rides</button>}
      </section>
      <h2 className="font-title text-title-md">✨ Rides heading your way</h2>
      <Status message={message} />
      {(busy || (!trips && !message)) && (
        <div aria-label="Loading rides" className="grid gap-gutter-md md:grid-cols-3 animate-pulse motion-reduce:animate-none">
          {[1, 2, 3].map((i) => <div key={i} className="h-40 rounded-md bg-light-surface-container-low" />)}
        </div>
      )}
      {!busy && shown?.length === 0 && (
        <div className={`${card} items-center text-center`}>
          <span className="text-6xl" aria-hidden="true">🛺</span>
          <p>No rides on your route yet!</p>
          <button className={secondary} onClick={() => go("post")}>Post a Ride</button>
        </div>
      )}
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
