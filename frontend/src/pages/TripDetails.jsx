import { useState } from "react";
import ReportDialog from "../ReportDialog.jsx";
import { Badge, Header, Status, TripHead, card, primary, secondary, share, useApi, when } from "../ui.jsx";

export default function TripDetails({ token, id }) {
  const [reporting, setReporting] = useState(false);
  const { data: trips, message, setMessage, send } = useApi(token, "/trips");
  const t = trips?.find((x) => x.id === id);
  const { data: pickups } = useApi(token, `/maps/pickups/${id}`);

  function join() {
    const leg = JSON.parse(sessionStorage.getItem("leg") || "null");
    if (leg?.ids.includes(id)) send(`/maps/join/${id}`, "Seat booked", leg);
    else send(`/trips/${id}/join`, "Seat booked");
  }

  return (
    <>
      <Header title="Trip details" back="trips" right={t && <Badge>{t.seats_left > 0 ? "Open" : "Trip full"}</Badge>} />
      <Status message={message} />
      {!trips && !message && <p>Loading...</p>}
      {trips && !t && <p className={card}>This trip is no longer available.</p>}
      {t && (
        <div className="flex flex-col gap-gutter-lg lg:grid lg:grid-cols-2 lg:items-start">
          <div className="flex flex-col gap-gutter-lg">
          <article className={card}>
            <TripHead trip={t} right={<Badge>{t.seats_left} left</Badge>} />
            <p className="text-body-md">Departure {when(t.departs_at)}</p>
            <p className="text-title-md">₹{t.share} per rider now</p>
            <p className="text-label-md">Vehicle: {t.vehicle}</p>
          </article>
          {t.driver && (
            <section className={card}>
              <h2 className="font-title text-title-md">Driver</h2>
              <p className="text-body-md">{t.driver.name}</p>
              <a className="underline text-body-md" href={`tel:${t.driver.phone.replace(/ /g, "")}`}>📞 {t.driver.phone}</a>
            </section>
          )}
          <section className={card}>
            <h2 className="font-title text-title-md">Riders ({t.riders.length} of {t.seats})</h2>
            {t.rider_info.map((r, i) => (
              <div key={i} className="flex justify-between gap-gutter-sm">
                <span>{r.name}{r.you && " (you)"}</span>
                <Badge>{r.host ? "Host" : r.confirmed ? "Confirmed" : "Joined"}</Badge>
              </div>
            ))}
          </section>
          {pickups?.map((p, i) => (
            <p key={i} className={card}>{p.name} boards about {when(p.eta)} at {p.place}</p>
          ))}
          </div>
          <div className="flex flex-col gap-gutter-md">
          {t.needs_confirm && <button className={primary} onClick={() => send(`/trips/${t.id}/confirm`, "Seat confirmed")}>Confirm my seat</button>}
          {!t.joined && (
            <button className={primary} disabled={t.seats_left <= 0} onClick={join}>
              {t.seats_left > 0 ? "Join" : "Trip full"}
            </button>
          )}
          <div className="grid grid-cols-2 gap-gutter-sm">
            <button className={secondary} onClick={() => share(t, setMessage)}>Share</button>
            {t.joined && <button className={secondary} onClick={() => send(`/trips/${t.id}/cancel`, "Seat cancelled")}>Cancel</button>}
          </div>
          <button className={secondary} onClick={() => setReporting(true)}>🚩 Report this ride</button>
          {reporting && <ReportDialog token={token} tripId={t.id} onClose={() => setReporting(false)} />}
          </div>
        </div>
      )}
    </>
  );
}
