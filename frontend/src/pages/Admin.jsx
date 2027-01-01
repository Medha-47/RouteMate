import { Badge, Header, Status, TripHead, card, field, primary, secondary, useApi, when } from "../ui.jsx";

export default function Admin({ token }) {
  const { data, message, send } = useApi(token, "/admin");
  const trips = new Map();
  data?.reports.forEach((r) => {
    if (!trips.has(r.trip_id)) trips.set(r.trip_id, { ...r, reports: [] });
    trips.get(r.trip_id).reports.push(r);
  });

  function act(path, question) {
    if (window.confirm(question)) send(`/admin/${path}`, "Done");
  }

  return (
    <>
      <Header title="Admin" subtitle="Reported trips" right={<Badge>{trips.size} reported</Badge>} />
      <Status message={message} />
      {data && trips.size === 0 && <p className={card}>No reports.</p>}
      <div className="grid gap-gutter-md md:grid-cols-2 lg:grid-cols-3 items-start">
      {[...trips.values()].map((r) => (
        <article key={r.trip_id} className={card}>
          <TripHead trip={{ origin: r.route.split(" to ")[0], destination: r.destination }} right={<Badge>Reported</Badge>} />
          <p className="text-body-md">Host: {r.owner}</p>
          <p className="text-label-sm">{when(r.departs_at)} · {r.reports.length} report(s){!r.trip_open && " · Trip cancelled"}</p>
          {r.reports.map((p) => (
            <div key={p.id} className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-xs">
              <p className="text-body-md">#{p.id} {p.reason}</p>
              {p.details && <p className="text-label-md break-words">{p.details}</p>}
              <p className="text-label-sm">By {p.reporter} (user {p.reporter_id}){p.submitted_at && `, ${when(p.submitted_at)}`}</p>
              <select aria-label={`Status of report ${p.id}`} className={field} value={p.status}
                onChange={(e) => send(`/admin/reports/${p.id}/status`, "Status updated", { status: e.target.value })}>
                <option>Pending</option><option>Under Review</option><option>Resolved</option>
              </select>
            </div>
          ))}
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
