import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { field, secondary } from "./ui.jsx";

export default function PlacePicker({ token, label, onPick, initial, locate }) {
  const [text, setText] = useState(initial?.name.slice(0, 80) || "");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [note, setNote] = useState("");

  const box = useRef(null);
  const map = useRef(null);
  const pin = useRef(null);
  const tapped = useRef(null);

  function show(lat, lon, zoom) {
    pin.current?.remove();
    pin.current = L.circleMarker([lat, lon], { radius: 9, color: "#9B2F00", fillOpacity: 0.9 }).addTo(map.current);
    map.current.setView([lat, lon], zoom ?? map.current.getZoom());
  }

  tapped.current = async ({ latlng }) => {
    const { lat, lng: lon } = latlng.wrap();
    show(lat, lon);
    onPick(null);
    setResults([]);
    setNote("Getting the place name...");
    const r = await fetch(`${import.meta.env.VITE_API_URL}/maps/reverse?lat=${lat}&lon=${lon}`,
      { headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
    const name = r?.ok ? (await r.json()).name : "Pinned point";
    setText(name.slice(0, 80));
    setNote("✓ Selected on map");
    onPick({ name, lat, lon });
  };

  useEffect(() => {
    map.current = L.map(box.current).setView([16.5062, 80.648], 11);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19, attribution: "© OpenStreetMap contributors",
    }).addTo(map.current);
    if (initial) show(initial.lat, initial.lon, 14);
    map.current.on("click", (e) => tapped.current(e));
    return () => map.current.remove();
  }, []);

  useEffect(() => { if (open) map.current.invalidateSize(); }, [open]);

  function here() {
    setNote("Finding you...");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { const latlng = L.latLng(coords.latitude, coords.longitude); map.current.setView(latlng, 15); tapped.current({ latlng }); },
      () => setNote("Location unavailable. Search or use the map."));
  }

  async function find() {
    setNote("Searching...");
    const r = await fetch(`${import.meta.env.VITE_API_URL}/maps/places?q=${encodeURIComponent(text)}`,
      { headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
    const data = r?.ok ? await r.json() : null;
    setResults(data || []);
    setNote(!data ? "Search failed. Type at least 3 letters." : data.length ? "Pick one:" : "No places found");
  }

  return (
    <div className="flex flex-col gap-gutter-xs">
      <div className="flex gap-gutter-xs">
        <input className={field} aria-label={label} placeholder={label} value={text}
          onChange={(e) => { setText(e.target.value); onPick(null); }}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); find(); } }} />
        <button type="button" className={secondary} onClick={find}>Find</button>
      </div>
      <p className="text-label-sm">{note || "Type a place and tap Find"}</p>
      {results.map((p) => (
        <button type="button" key={p.name} className="text-left text-label-md underline"
          onClick={() => { setText(p.name.slice(0, 80)); setResults([]); setNote("✓ Selected"); show(p.lat, p.lon, 15); onPick(p); }}>{p.name}</button>
      ))}
      <div className="flex gap-gutter-md text-label-md underline">
        <button type="button" onClick={() => setOpen(!open)}>🗺️ {open ? "Hide map" : "Choose on map"}</button>
        {locate && <button type="button" onClick={here}>📡 Use my location</button>}
      </div>
      <div ref={box} style={{ display: open ? "block" : "none" }} className="h-56 w-full rounded-md border border-light-outline-variant isolate" />
    </div>
  );
}
