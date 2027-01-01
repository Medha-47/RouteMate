import { useState } from "react";
import { Header, Icon, Status, field, go, primary, secondary, useApi } from "../ui.jsx";

const PICKUPS = ["Main Gate", "North Hostel", "Engineering Block"];

export default function PostTrip({ token }) {
  const { message, send } = useApi(token, "/trips");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [seats, setSeats] = useState(3);
  const [fare, setFare] = useState("");

  async function post(e) {
    e.preventDefault();
    const { date, time } = Object.fromEntries(new FormData(e.target));
    const result = await send("/trips", "Trip posted", {
      origin, destination, seats, fare: Number(fare), departs_at: new Date(`${date}T${time}`).toISOString(),
    });
    if (result) go(`trip/${result.id}`);
  }

  return (
    <>
      <Header title="Post a trip" subtitle="Share cab details with students" back="trips" />
      <form onSubmit={post} className="flex flex-col gap-gutter-md">
        <label className="text-label-md">Pickup point
          <input className={field} value={origin} onChange={(e) => setOrigin(e.target.value)} minLength="2" maxLength="80" placeholder="Main Campus Gate" required />
        </label>
        <div className="flex flex-wrap gap-gutter-xs">
          {PICKUPS.map((p) => <button type="button" key={p} className={secondary} onClick={() => setOrigin(p)}>{p}</button>)}
        </div>
        <div className="grid grid-cols-2 gap-gutter-sm">
          <button type="button" className={secondary} onClick={() => setDestination("Airport")}><Icon name="flight_takeoff" />Airport</button>
          <button type="button" className={secondary} onClick={() => setDestination("Railway Station")}><Icon name="train" />Station</button>
        </div>
        <input className={field} aria-label="Destination" value={destination} onChange={(e) => setDestination(e.target.value)} minLength="2" maxLength="80" placeholder="Terminal or station name" required />
        <div className="grid grid-cols-2 gap-gutter-md">
          <label className="text-label-md">Date<input name="date" type="date" className={field} required /></label>
          <label className="text-label-md">Time<input name="time" type="time" className={field} required /></label>
        </div>
        <div className="grid grid-cols-2 gap-gutter-md">
          <div className="text-label-md">Total seats, with you
            <div className="min-h-[48px] rounded border border-light-outline-variant bg-white flex items-center justify-between">
              <button type="button" aria-label="Decrease seats" className="w-12 h-12" onClick={() => setSeats(Math.max(2, seats - 1))}>−</button>
              <span>{seats}</span>
              <button type="button" aria-label="Increase seats" className="w-12 h-12" onClick={() => setSeats(Math.min(6, seats + 1))}>+</button>
            </div>
          </div>
          <label className="text-label-md">Total fare (₹)
            <input type="number" min="1" max="20000" className={field} value={fare} onChange={(e) => setFare(e.target.value)} required />
          </label>
        </div>
        <p className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-md text-label-md flex justify-between">
          <span>Share if all seats fill</span>
          <span className="text-light-primary">₹{Math.ceil((Number(fare) || 0) / seats)}</span>
        </p>
        <Status message={message} />
        <button className={primary}>Post trip</button>
      </form>
    </>
  );
}
