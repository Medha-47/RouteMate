import { useState } from "react";
import PlacePicker from "../PlacePicker.jsx";
import { Header, Status, field, go, primary, useApi } from "../ui.jsx";

export default function PostTrip({ token }) {
  const { message, send } = useApi(token, "/trips");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [seats, setSeats] = useState(3);
  const [fare, setFare] = useState("");
  const [vehicle, setVehicle] = useState("Car");
  const [other, setOther] = useState("");
  const [mode, setMode] = useState("equal");
  const [price, setPrice] = useState("");
  const [min, setMin] = useState(2);
  const [note, setNote] = useState("");
  const [driver, setDriver] = useState("");
  const [phone, setPhone] = useState("");
  const [from, setFrom] = useState(null);
  const [to, setTo] = useState(null);

  async function post(e) {
    e.preventDefault();
    if (!from || !to) return setNote("Use Find and pick both places");
    if (driver.trim().length < 2 || phone.replace(/ /g, "").length < 10) return setNote("Enter the driver's name and number");
    setNote("");
    const { date, time, women } = Object.fromEntries(new FormData(e.target));
    const result = await send("/trips", "Trip posted", {
      origin, destination, seats, women_only: !!women, fare: Number(fare), mode, per_person: mode === "fixed" ? Number(price) : 0, min_people: Number(min),
      driver_name: driver.trim(), driver_phone: phone.trim(),
      vehicle: vehicle === "Other" ? other : vehicle, departs_at: new Date(`${date}T${time}`).toISOString(),
    });
    if (!result) return;
    await send(`/maps/route/${result.id}`, "Route saved", { from_lat: from.lat, from_lon: from.lon, to_lat: to.lat, to_lon: to.lon });
    go(`trip/${result.id}`);
  }

  return (
    <>
      <Header title="Post a Ride" subtitle="Share cab details with students" back="trips" />
      <form onSubmit={post} className="flex flex-col gap-gutter-md lg:grid lg:grid-cols-2 lg:gap-8 lg:items-start">
        <div className="flex flex-col gap-gutter-md">
        <PlacePicker token={token} label="Leaving from" placeholder="Choose pickup location" locate onPick={(p) => { setFrom(p); setOrigin(p ? p.name.slice(0, 80) : ""); }} />
        <PlacePicker token={token} label="Heading to" placeholder="Where's the plan?" onPick={(p) => { setTo(p); setDestination(p ? p.name.slice(0, 80) : ""); }} />
        </div>
        <div className="flex flex-col gap-gutter-md lg:bg-white lg:border lg:border-light-outline-variant lg:rounded-lg lg:p-6">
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
          <label className="text-label-md">{mode === "fixed" ? "Otherwise split this total (₹)" : "Total trip cost (₹)"}
            <input type="number" min="1" max="20000" className={field} value={fare} onChange={(e) => setFare(e.target.value)} required />
          </label>
        </div>
        <label className="text-label-md">Vehicle type
          <select className={field} value={vehicle} onChange={(e) => setVehicle(e.target.value)}>
            <option value="Car">🚗 Car</option><option value="Auto">🛺 Auto</option><option value="Bus">🚌 Bus</option><option value="Other">🏍️ Other</option>
          </select></label>
        {vehicle === "Other" && <input className={field} aria-label="Vehicle type" placeholder="Enter your vehicle type" minLength="2" maxLength="40" value={other} onChange={(e) => setOther(e.target.value)} required />}
        <div className="grid grid-cols-2 gap-gutter-md">
          <label className="text-label-md">Driver name<input className={field} minLength="2" maxLength="60" required value={driver} onChange={(e) => setDriver(e.target.value)} /></label>
          <label className="text-label-md">Driver number<input type="tel" className={field} pattern="\+?[0-9 ]{10,15}" title="10 to 15 digits" required value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        </div>
        <p className="text-label-md">Only riders who join this ride can see these. Ask the driver before adding them.</p>
        <fieldset className="text-label-md flex flex-col gap-gutter-xs"><legend>How do you want to split the fare?</legend>
          {[["equal", "Split total fare equally"], ["fixed", "Set a fixed price per person"]].map(([key, text]) => (
            <label key={key} className="flex items-center gap-gutter-sm"><input type="radio" checked={mode === key} onChange={() => setMode(key)} />{text}</label>
          ))}</fieldset>
        {mode === "fixed" && (
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="text-label-md">If more than this many people, each pays (₹)<input type="number" min="1" max="20000" className={field} value={price} onChange={(e) => setPrice(e.target.value)} required /></label>
            <label className="text-label-md">Threshold (people, with you)<input type="number" min="2" max="6" className={field} value={min} onChange={(e) => setMin(e.target.value)} required /></label>
          </div>
        )}
        <div className="rounded-md border border-light-outline-variant p-gutter-md text-label-md">
          {Array.from({ length: seats }, (_, i) => i + 1).map((n) => (
            <p key={n}>{n} rider{n > 1 && "s"}: ₹{mode === "fixed" && n > min ? price || 0 : +(Math.ceil(((Number(fare) || 0) * 100) / n) / 100).toFixed(2)} each</p>
          ))}
        </div>
        <label className="text-label-md flex items-center gap-gutter-sm"><input type="checkbox" name="women" />Female-only ride</label>
        <Status message={note || message} />
        <button className={primary}>Post trip</button>
        </div>
      </form>
    </>
  );
}
