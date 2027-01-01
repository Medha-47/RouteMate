import { useState } from "react";
import { Badge, Header, Status, TripHead, card, field, go, kind, primary, secondary, share, useApi, when } from "../ui.jsx";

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
          className={value === key ? primary : secondary}>{text}</button>
      ))}
    </div>
  );
}

export default function TripList({ token }) {
  const { data: trips, message, setMessage, send } = useApi(token, "/trips");
  const [type, setType] = useState("all");
  const [day, setDay] = useState("all");
  const [search, setSearch] = useState("");

  const shown = trips?.filter((t) =>
    (type === "all" || kind(t.destination) === type) &&
    (day === "all" || new Date(t.departs_at).toDateString() === daysAhead(day === "today" ? 0 : 1)) &&
    t.destination.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <>
      <Header title="Route Mate" subtitle="Shared student cabs" right={shown && <Badge>{shown.length} trips</Badge>} />
      <button className={primary} onClick={() => go("post")}>Post a trip</button>
      <Chips label="Destination" value={type} onChange={setType} options={[["all", "All"], ["airport", "Airport"], ["station", "Station"]]} />
      <Chips label="Date" value={day} onChange={setDay} options={[["all", "All dates"], ["today", "Today"], ["tomorrow", "Tomorrow"]]} />
      <input className={field} placeholder="Search destination" aria-label="Search destination" value={search} onChange={(e) => setSearch(e.target.value)} />
      <Status message={message} />
      {!trips && !message && <p>Loading trips...</p>}
      {shown?.length === 0 && <p className={card}>No trips match. Change the filters or post one.</p>}
      <div className="grid gap-gutter-md md:grid-cols-2 lg:grid-cols-3 items-start">
      {shown?.map((t) => (
        <article key={t.id} className={card}>
          <TripHead trip={t} right={<Badge>{t.seats_left} left</Badge>} />
          <p className="text-body-md border-t border-light-outline-variant pt-gutter-sm">{when(t.departs_at)} · ₹{t.share} per rider</p>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <button className={secondary} onClick={() => share(t, setMessage)}>Share</button>
            {t.joined ? (
              <button className={secondary} onClick={() => go(`trip/${t.id}`)}>You joined</button>
            ) : (
              <button className={primary} disabled={t.seats_left <= 0} onClick={() => send(`/trips/${t.id}/join`, "Seat booked")}>
                {t.seats_left > 0 ? "Join cab" : "Trip full"}
              </button>
            )}
          </div>
          <button className="text-label-md underline" onClick={() => go(`trip/${t.id}`)}>View details</button>
        </article>
      ))}
      </div>
    </>
  );
}
