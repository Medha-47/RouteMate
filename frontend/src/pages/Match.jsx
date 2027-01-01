import { useState } from "react";
import PlacePicker from "../PlacePicker.jsx";
import { Header, Status, TripHead, card, go, primary, useApi, when } from "../ui.jsx";

export default function Match({ token }) {
  const { message, setMessage, send } = useApi(token, "/trips");
  const [from, setFrom] = useState(null);
  const [to, setTo] = useState(null);
  const [found, setFound] = useState(null);
  const leg = from && to && { from_lat: from.lat, from_lon: from.lon, to_lat: to.lat, to_lon: to.lon };

  async function search() {
    setMessage("Searching...");
    const r = await fetch(`${import.meta.env.VITE_API_URL}/maps/match?${new URLSearchParams(leg)}`,
      { headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
    setMessage(r?.ok ? "" : "Could not search. Try again.");
    setFound(r?.ok ? await r.json() : null);
  }

  async function join(id) {
    if (await send(`/maps/join/${id}`, "Seat booked", { ...leg, place: from.name.slice(0, 200) })) go(`trip/${id}`);
  }

  return (
    <>
      <Header title="On my way" subtitle="Cabs passing your pickup point" />
      <PlacePicker token={token} label="Where are you?" onPick={(p) => { setFrom(p); setFound(null); }} />
      <PlacePicker token={token} label="Where to?" onPick={(p) => { setTo(p); setFound(null); }} />
      <button className={primary} disabled={!leg} onClick={search}>Find cabs</button>
      <Status message={message} />
      {found?.length === 0 && <p className={card}>No cab passes within 2 km of both places.</p>}
      {found?.map((t) => (
        <article key={t.id} className={card}>
          <TripHead trip={t} />
          <p className="text-title-md">Reaches you about {when(t.eta)}</p>
          <p className="text-body-md">{t.off_km} km from the route · ₹{t.share} per rider if you join</p>
          <button className={primary} onClick={() => join(t.id)}>Join from here</button>
        </article>
      ))}
      <p className="text-label-sm">Times are estimates without traffic. Map data © OpenStreetMap contributors.</p>
    </>
  );
}
