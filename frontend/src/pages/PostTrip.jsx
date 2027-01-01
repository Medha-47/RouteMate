import { useState } from "react";
import PlacePicker from "../PlacePicker.jsx";
import { Header, Status, field, go, primary, useApi } from "../ui.jsx";

export default function PostTrip({ token }) {
  const { message, send } = useApi(token, "/trips");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [seats, setSeats] = useState(3);
  const [fare, setFare] = useState("");
  const [note, setNote] = useState("");
  const [from, setFrom] = useState(null);
  const [to, setTo] = useState(null);

  async function post(e) {
    e.preventDefault();
    if (!from || !to) return setNote("Use Find and pick both places");
    setNote("");
    const { date, time, women } = Object.fromEntries(new FormData(e.target));
    const result = await send("/trips", "Trip posted", {
      origin, destination, seats, women_only: !!women, fare: Number(fare), departs_at: new Date(`${date}T${time}`).toISOString(),
    });
    if (!result) return;
    await send(`/maps/route/${result.id}`, "Route saved", { from_lat: from.lat, from_lon: from.lon, to_lat: to.lat, to_lon: to.lon });
    go(`trip/${result.id}`);
  }

  return (
    <>
      <Header title="Post a Ride" subtitle="Share cab details with students" back="trips" />
      <form onSubmit={post} className="flex flex-col gap-gutter-md">
        <PlacePicker token={token} label="Leaving from" placeholder="Choose pickup location" locate onPick={(p) => { setFrom(p); setOrigin(p ? p.name.slice(0, 80) : ""); }} />
        <PlacePicker token={token} label="Heading to" placeholder="Where's the plan?" onPick={(p) => { setTo(p); setDestination(p ? p.name.slice(0, 80) : ""); }} />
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
        <label className="text-label-md flex items-center gap-gutter-sm"><input type="checkbox" name="women" />Female-only ride</label>
        <Status message={note || message} />
        <button className={primary}>Post trip</button>
      </form>
    </>
  );
}
