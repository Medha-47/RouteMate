import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { field, primary, secondary } from "./ui.jsx";

export const tiles = (map) => L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  { maxZoom: 19, attribution: "© OpenStreetMap contributors" }).addTo(map);
export const dot = (p, color = "#9B2F00") => L.circleMarker([p.lat, p.lon], { radius: 9, color, fillOpacity: 0.9 });
const recents = () => { try { return JSON.parse(localStorage.getItem("recent")) || []; } catch { return []; } };
const label_of = (p) => [...new Set([p.name, p.street, p.city || p.county, p.state])].filter(Boolean).join(", ");

function MapModal({ token, start, onClose, onConfirm }) {
  const box = useRef(null);
  const [place, setPlace] = useState(start);

  useEffect(() => {
    const map = L.map(box.current).setView(start ? [start.lat, start.lon] : [16.5062, 80.648], start ? 15 : 11);
    tiles(map);
    let pin = start && dot(start).addTo(map);
    map.on("click", async ({ latlng }) => {
      const { lat, lng: lon } = latlng.wrap();
      pin?.remove();
      pin = dot({ lat, lon }).addTo(map);
      setPlace(null);
      const r = await fetch(`${import.meta.env.VITE_API_URL}/maps/reverse?lat=${lat}&lon=${lon}`,
        { headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
      setPlace({ lat, lon, name: r?.ok ? (await r.json()).name : "Pinned point" });
    });
    return () => map.remove();
  }, []);

  return (
    <div role="dialog" aria-modal="true" aria-label="Choose on map" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-gutter-md">
      <div className="bg-white rounded-md p-gutter-md w-full max-w-2xl flex flex-col gap-gutter-sm">
        <div ref={box} className="h-[55vh] w-full isolate" />
        <p className="text-label-md">{place?.name || "Tap the map to drop a pin"}</p>
        <div className="grid grid-cols-2 gap-gutter-sm">
          <button type="button" className={secondary} onClick={onClose}>Close</button>
          <button type="button" className={primary} disabled={!place} onClick={() => onConfirm(place)}>Confirm place</button>
        </div>
      </div>
    </div>
  );
}

export default function PlacePicker({ token, label, placeholder, onPick, initial, locate }) {
  const [text, setText] = useState(initial?.name.slice(0, 80) || "");
  const [results, setResults] = useState(null);
  const [note, setNote] = useState("");
  const [modal, setModal] = useState(false);

  async function search() {
    if (text.trim().length < 3) return setNote("Type at least 3 letters.");
    setNote("Searching...");
    const r = await fetch(`${import.meta.env.VITE_API_URL}/maps/places?q=${encodeURIComponent(text.trim())}`,
      { headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
    if (!r?.ok) return setNote("Search failed. Use the map.");
    const found = await r.json();
    setResults(found);
    setNote(found.length ? "" : "No places found. Try a shorter name or the map.");
  }

  function pick(p) {
    setText(p.name.slice(0, 80));
    setResults(null); setNote(""); setModal(false);
    try { localStorage.setItem("recent", JSON.stringify([p, ...recents().filter((x) => x.name !== p.name)].slice(0, 4))); } catch {}
    onPick(p);
  }

  function here() {
    setNote("Finding you...");
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      const lat = coords.latitude, lon = coords.longitude;
      const r = await fetch(`${import.meta.env.VITE_API_URL}/maps/reverse?lat=${lat}&lon=${lon}`,
        { headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
      pick({ lat, lon, name: r?.ok ? (await r.json()).name : "My location" });
    }, () => setNote("Location unavailable. Search or use the map."));
  }

  const [focus, setFocus] = useState(false);
  const list = results || (focus && !text ? recents() : []);

  return (
    <div className="flex flex-col gap-gutter-xs" onFocus={() => setFocus(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { setFocus(false); setResults(null); } }}>
      <label className="text-label-md">{label}</label>
      <div className="flex gap-gutter-xs">
      <div className="relative flex-1">
        <input className={`${field} pr-12`} aria-label={label} placeholder={placeholder} value={text}
          onChange={(e) => { setText(e.target.value); setResults(null); onPick(null); }}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); search(); } }} />
        <button type="button" aria-label={`Choose ${label} on map`} className="absolute right-0 top-0 h-12 w-12" onClick={() => setModal(true)}>📍</button>
        {list.length > 0 && (
          <div className="absolute z-30 inset-x-0 bg-white border border-light-outline-variant rounded-md shadow-lg">
            {list.map((p, i) => (
              <button type="button" key={i} className="block w-full text-left text-label-md p-gutter-sm" onClick={() => pick(p)}>{results ? "" : "🕘 "}{p.name}</button>
            ))}
          </div>
        )}
      </div>
      <button type="button" className={secondary} onClick={search}>Find</button>
      </div>
      <div className="flex gap-gutter-md text-label-sm underline">
        {locate && <button type="button" onClick={here}>◎ Use my current location</button>}
        <button type="button" onClick={() => setModal(true)}>Choose on map</button>
      </div>
      {note && <p className="text-label-sm" role="status">{note}</p>}
      {modal && <MapModal token={token} onClose={() => setModal(false)} onConfirm={pick} />}
    </div>
  );
}
