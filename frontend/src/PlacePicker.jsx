import { useState } from "react";
import { field, secondary } from "./ui.jsx";

export default function PlacePicker({ token, label, onPick }) {
  const [text, setText] = useState("");
  const [results, setResults] = useState([]);
  const [note, setNote] = useState("");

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
      <p className="text-label-sm">{note}</p>
      {results.map((p) => (
        <button type="button" key={p.name} className="text-left text-label-md underline"
          onClick={() => { setText(p.name.slice(0, 80)); setResults([]); setNote("✓ Selected"); onPick(p); }}>{p.name}</button>
      ))}
    </div>
  );
}
