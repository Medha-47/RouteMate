import { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL;
const card = "w-full rounded-md bg-white border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md";
const field = "w-full min-h-[48px] rounded border-light-outline-variant bg-white focus:border-light-primary focus:ring-light-primary";
const primary = "min-h-[48px] px-gutter-md rounded bg-light-primary text-light-on-primary text-label-lg disabled:opacity-50";
const secondary = "min-h-[48px] px-gutter-sm rounded border border-light-outline-variant bg-white text-label-md flex items-center justify-center gap-gutter-xs";

function Icon({ name }) {
  return <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{name}</span>;
}

function kind(destination) {
  if (/airport|terminal/i.test(destination)) return "airport";
  if (/station|railway/i.test(destination)) return "station";
  return "other";
}

function daysAhead(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toDateString();
}

function Chips({ label, options, value, onChange }) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-3 gap-gutter-sm">
      {options.map(([key, text]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}
          className={value === key ? primary + " !text-label-md" : secondary}>
          {text}
        </button>
      ))}
    </div>
  );
}

export default function Trips({ token }) {
  const [trips, setTrips] = useState(null);
  const [view, setView] = useState("list");
  const [type, setType] = useState("all");
  const [day, setDay] = useState("all");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [seats, setSeats] = useState(3);
  const [fare, setFare] = useState("");
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  function load() {
    fetch(`${API}/trips`, { headers })
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then(setTrips)
      .catch(() => setMessage("Could not load trips. Refresh to retry."));
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, []);

  async function send(path, done, body) {
    try {
      const r = await fetch(`${API}${path}`, {
        method: "POST", headers, body: body && JSON.stringify(body),
      });
      const data = await r.json();
      setMessage(r.ok ? done : typeof data.detail === "string" ? data.detail : "Check your values");
      load();
      return r.ok;
    } catch {
      setMessage("Cannot reach the server. Try again.");
      return false;
    }
  }

  async function post(e) {
    e.preventDefault();
    const { date, time, ...rest } = Object.fromEntries(new FormData(e.target));
    const body = { ...rest, seats, fare: Number(fare), departs_at: new Date(`${date}T${time}`).toISOString() };
    if (await send("/trips", "Trip posted", body)) {
      setFare("");
      setView("list");
    }
  }

  async function share(t) {
    const text = `${t.origin} to ${t.destination}, ${new Date(t.departs_at).toLocaleString()}. ${window.location.origin}`;
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Trip details copied");
    } catch {
      setMessage(text);
    }
  }

  const shown = trips?.filter((t) =>
    (type === "all" || kind(t.destination) === type) &&
    (day === "all" || new Date(t.departs_at).toDateString() === daysAhead(day === "today" ? 0 : 1)) &&
    t.destination.toLowerCase().includes(search.trim().toLowerCase()));

  const status = message && (
    <p role="status" className="rounded bg-light-surface-container-low border border-light-outline-variant p-gutter-sm text-body-md">{message}</p>
  );

  if (view === "post")
    return (
      <form onSubmit={post} className="flex flex-col gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <button type="button" aria-label="Back to trip list" onClick={() => setView("list")} className={secondary}>
            <Icon name="arrow_back" />
          </button>
          <h2 className="font-headline text-headline-md">Post a trip</h2>
        </div>
        <label className="text-label-md">Pickup point
          <input name="origin" className={field} minLength="2" maxLength="80" placeholder="Main Campus Gate" required />
        </label>
        <label className="text-label-md">Destination
          <input name="destination" className={field} minLength="2" maxLength="80" placeholder="Airport Terminal 2 or Central Station" required />
        </label>
        <div className="grid grid-cols-2 gap-gutter-md">
          <label className="text-label-md">Date<input name="date" type="date" className={field} required /></label>
          <label className="text-label-md">Departure time<input name="time" type="time" className={field} required /></label>
        </div>
        <div className="grid grid-cols-2 gap-gutter-md">
          <div className="text-label-md">Total seats, with you
            <div className="min-h-[48px] rounded border border-light-outline-variant bg-white flex items-center justify-between">
              <button type="button" aria-label="Decrease seats" className="w-12 h-12" onClick={() => setSeats(Math.max(2, seats - 1))}>−</button>
              <span>{seats}</span>
              <button type="button" aria-label="Increase seats" className="w-12 h-12" onClick={() => setSeats(Math.min(6, seats + 1))}>+</button>
            </div>
          </div>
          <label className="text-label-md">Total cab fare (₹)
            <input type="number" min="1" max="20000" value={fare} onChange={(e) => setFare(e.target.value)} className={field} required />
          </label>
        </div>
        <p className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-md text-label-md flex justify-between">
          <span>Share if all seats fill</span>
          <span className="text-light-primary">₹{Math.ceil((Number(fare) || 0) / seats)}</span>
        </p>
        {status}
        <button className={primary}>Post trip</button>
      </form>
    );

  return (
    <section className="flex flex-col gap-gutter-md">
      <button className={primary} onClick={() => { setMessage(""); setView("post"); }}>Post a trip</button>
      <Chips label="Filter by destination" value={type} onChange={setType}
        options={[["all", "All"], ["airport", "Airport"], ["station", "Station"]]} />
      <Chips label="Filter by date" value={day} onChange={setDay}
        options={[["all", "All dates"], ["today", "Today"], ["tomorrow", "Tomorrow"]]} />
      <input className={field} placeholder="Search destination" aria-label="Search destination"
        value={search} onChange={(e) => setSearch(e.target.value)} />
      {status}
      {!trips && !message && <p>Loading trips...</p>}
      {shown?.length === 0 && <p className={card}>No trips match. Change the filters or post one.</p>}
      {shown?.map((t) => (
        <article key={t.id} className={card}>
          <div className="flex items-start justify-between gap-gutter-sm">
            <div>
              <h3 className="font-title text-title-md flex items-center gap-gutter-xs">
                <Icon name={{ airport: "flight_takeoff", station: "train", other: "location_on" }[kind(t.destination)]} />
                {t.destination}
              </h3>
              <p className="text-body-md text-light-on-surface-variant">From {t.origin}</p>
            </div>
            <span className="shrink-0 rounded border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-label-sm">
              {t.seats_left} {t.seats_left === 1 ? "seat" : "seats"} left
            </span>
          </div>
          <div className="border-t border-light-outline-variant pt-gutter-sm text-body-md">
            <p>{new Date(t.departs_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</p>
            <p className="text-title-md">₹{t.share} per rider now</p>
            <p className="text-light-on-surface-variant">Riders: {t.riders.join(", ")}</p>
          </div>
          {t.needs_confirm && (
            <button className={primary} onClick={() => send(`/trips/${t.id}/confirm`, "Seat confirmed")}>
              Confirm seat, or it is released 3 hours before departure
            </button>
          )}
          {t.confirmed && <p className="text-label-md text-light-primary">Your seat is confirmed</p>}
          <div className="grid grid-cols-3 gap-gutter-sm">
            <button className={secondary} onClick={() => share(t)}><Icon name="share" />Share</button>
            {t.joined ? (
              <button className={secondary + " col-span-2"} onClick={() => send(`/trips/${t.id}/cancel`, "Seat cancelled")}>Cancel my seat</button>
            ) : (
              <button className={primary + " col-span-2"} disabled={t.seats_left <= 0} onClick={() => send(`/trips/${t.id}/join`, "Seat booked")}>
                {t.seats_left > 0 ? "Join cab" : "Trip full"}
              </button>
            )}
          </div>
          <button className="self-end text-label-sm underline text-light-on-surface-variant"
            onClick={() => send(`/trips/${t.id}/report`, "Trip reported", { reason: "Looks fake or spam" })}>
            Report
          </button>
        </article>
      ))}
    </section>
  );
}
