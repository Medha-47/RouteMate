import { useState } from "react";
import { Badge, Header, Status, TripHead, card, go, primary, secondary, useApi, when } from "../ui.jsx";

export default function MyRides({ token }) {
  const { data: rides, message, send } = useApi(token, "/trips/mine");
  const [cancelled, setCancelled] = useState(false);
  const count = (value) => rides?.filter((r) => r.cancelled === value).length ?? 0;
  const shown = rides?.filter((r) => r.cancelled === cancelled);

  return (
    <>
      <Header title="My Crew / My Rides" subtitle="Your booked and cancelled cabs" right={<Badge>{rides?.filter((r) => !r.cancelled && !r.completed).length ?? 0} upcoming</Badge>} />
      <div className="grid grid-cols-2 gap-gutter-sm">
        <button className={cancelled ? secondary : primary} onClick={() => setCancelled(false)}>Rides ({count(false)})</button>
        <button className={cancelled ? primary : secondary} onClick={() => setCancelled(true)}>Cancelled ({count(true)})</button>
      </div>
      <Status message={message} />
      {shown?.length === 0 && <p className={card}>Nothing here yet.</p>}
      <div className="grid gap-gutter-md md:grid-cols-2 lg:grid-cols-3 items-start">
      {shown?.map((r) => (
        <article key={r.id} className={card}>
          <TripHead trip={r} right={<Badge>{r.cancelled ? "Cancelled" : r.completed ? "Completed" : r.needs_confirm ? "Needs confirm" : r.confirmed ? "Confirmed" : "Booked"}</Badge>} />
          <p className="text-body-md">{when(r.departs_at)}{!r.cancelled && ` · ₹${r.share} per rider`}</p>
          {!r.cancelled && !r.completed && (
            <div className="grid grid-cols-2 gap-gutter-sm">
              <button className={secondary} onClick={() => send(`/trips/${r.id}/cancel`, "Seat cancelled")}>Cancel</button>
              {r.needs_confirm
                ? <button className={primary} onClick={() => send(`/trips/${r.id}/confirm`, "Seat confirmed")}>Confirm</button>
                : <button className={secondary} onClick={() => go(`trip/${r.id}`)}>Details</button>}
            </div>
          )}
        </article>
      ))}
      </div>
    </>
  );
}
