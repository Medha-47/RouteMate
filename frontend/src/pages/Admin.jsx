import { Badge, Header, Status, TripHead, card, primary, secondary, useApi, when } from "../ui.jsx";

export default function Admin({ token }) {
  const { data, message, send } = useApi(token, "/admin");
  const trips = new Map();
  data?.reports.forEach((r) => {
    if (!trips.has(r.trip_id)) trips.set(r.trip_id, { ...r, reasons: [] });
    trips.get(r.trip_id).reasons.push(r.reason);
  });

  function act(path, question) {
    if (window.confirm(question)) send(`/admin/${path}`, "Done");
  }

  return (
    <>
      <Header title="Admin" subtitle="Reported trips" right={<Badge>{trips.size} open</Badge>} />
      <Status message={message} />
      {data && trips.size === 0 && <p className={card}>No open reports.</p>}
      <div className="grid gap-gutter-md md:grid-cols-2 lg:grid-cols-3 items-start">
      {[...trips.values()].map((r) => (
        <article key={r.trip_id} className={card}>
          <TripHead trip={{ origin: r.route.split(" to ")[0], destination: r.destination }} right={<Badge>Reported</Badge>} />
          <p className="text-body-md">Host: {r.owner}</p>
          <p className="text-body-md">{r.reasons[0]}</p>
          <p className="text-label-sm">{when(r.departs_at)} · {r.reasons.length} report(s)</p>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <button className={secondary} onClick={() => act(`trips/${r.trip_id}/cancel`, "Cancel this trip?")}>Cancel trip</button>
            <button className={primary} onClick={() => act(`users/${r.owner_id}/block`, `Block ${r.owner}?`)}>Block user</button>
          </div>
        </article>
      ))}
      </div>
      {data?.blocked.map((u) => (
        <div key={u.id} className={card}>
          <p>{u.name} is blocked</p>
          <button className={secondary} onClick={() => act(`users/${u.id}/unblock`, `Unblock ${u.name}?`)}>Unblock</button>
        </div>
      ))}
    </>
  );
}
