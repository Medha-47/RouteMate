import { useCallback, useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL;

export const card = "w-full rounded-md bg-white border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md";
export const field = "w-full min-h-[48px] rounded border-light-outline-variant bg-white focus:border-light-primary focus:ring-light-primary";
export const primary = "min-h-[48px] px-gutter-md rounded bg-light-primary text-light-on-primary text-label-lg flex items-center justify-center gap-gutter-xs disabled:opacity-50";
export const secondary = "min-h-[48px] px-gutter-md rounded border border-light-outline-variant bg-white text-label-md flex items-center justify-center gap-gutter-xs";

export const go = (page) => { window.location.hash = `#/${page}`; };
export const when = (value) => new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

export function kind(destination) {
  if (/airport|terminal/i.test(destination)) return "airport";
  if (/station|railway/i.test(destination)) return "station";
  return "other";
}

export function Icon({ name }) {
  return <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{name}</span>;
}

export function DestinationIcon({ destination }) {
  return <Icon name={{ airport: "flight_takeoff", station: "train", other: "location_on" }[kind(destination)]} />;
}

export function Badge({ children }) {
  return (
    <span className="shrink-0 rounded border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs text-label-sm">
      {children}
    </span>
  );
}

export function Header({ title, subtitle, back, right }) {
  return (
    <header className="flex items-center justify-between gap-gutter-sm">
      <div className="flex items-center gap-gutter-sm">
        {back && (
          <button type="button" aria-label="Back" onClick={() => (window.history.length > 1 ? window.history.back() : go(back))} className="h-10 w-10 shrink-0 rounded bg-light-primary text-light-on-primary">
            <Icon name="arrow_back" />
          </button>
        )}
        <div>
          <h1 className="font-headline text-headline-md">{title}</h1>
          {subtitle && <p className="text-label-sm text-light-on-surface-variant">{subtitle}</p>}
        </div>
      </div>
      {right}
    </header>
  );
}

export function Status({ message }) {
  return message ? (
    <p role="status" className="rounded bg-light-surface-container-low border border-light-outline-variant p-gutter-sm text-body-md">{message}</p>
  ) : null;
}

export function TripHead({ trip, right }) {
  return (
    <div className="flex items-start justify-between gap-gutter-sm">
      <div>
        <h2 className="font-title text-title-md flex items-center gap-gutter-xs">
          <DestinationIcon destination={trip.destination} />{trip.destination}
        </h2>
        <p className="text-body-md text-light-on-surface-variant">From {trip.origin}</p>
      </div>
      {right}
    </div>
  );
}

// Loads a list from the API, refreshes it every 10 seconds and sends actions.
export function useApi(token, path) {
  const [data, setData] = useState(null);
  const [message, setMessage] = useState("");

  const load = useCallback(() => {
    fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then(setData)
      .catch(() => setMessage("Could not load. Refresh to retry."));
  }, [token, path]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, [load]);

  async function send(url, done, body) {
    try {
      const r = await fetch(`${API}${url}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: body && JSON.stringify(body),
      });
      const result = await r.json();
      setMessage(r.ok ? done : typeof result.detail === "string" ? result.detail : "Check your values");
      load();
      return r.ok ? result : null;
    } catch {
      setMessage("Cannot reach the server. Try again.");
      return null;
    }
  }

  return { data, message, setMessage, send };
}

export async function share(trip, setMessage) {
  const text = `${trip.origin} to ${trip.destination}, ${when(trip.departs_at)}. ${window.location.origin}/#/trip/${trip.id}`;
  try {
    await navigator.clipboard.writeText(text);
    setMessage("Trip link copied");
  } catch {
    setMessage(text);
  }
}
