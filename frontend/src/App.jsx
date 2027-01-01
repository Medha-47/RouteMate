import { useEffect, useState } from "react";
import Login from "./Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import MyRides from "./pages/MyRides.jsx";
import PostTrip from "./pages/PostTrip.jsx";
import TripDetails from "./pages/TripDetails.jsx";
import TripList from "./pages/TripList.jsx";
import { Icon, go } from "./ui.jsx";

const API = import.meta.env.VITE_API_URL;

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("token") || sessionStorage.getItem("token"));
  const [user, setUser] = useState(null);
  const [gender, setGender] = useState("");
  const [message, setMessage] = useState("");
  const [hash, setHash] = useState(window.location.hash);

  useEffect(() => {
    const update = () => { setHash(window.location.hash); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  function logout() {
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
    setToken(null);
    setUser(null);
    setMessage("");
    go("login");
  }

  useEffect(() => {
    if (!token) return;
    fetch(`${API}/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => {
        if (r.status === 401) logout();
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then(setUser)
      .then(() => fetch(`${API}/trips/gender`, { headers: { Authorization: `Bearer ${token}` } }))
      .then((r) => r.json()).then((d) => setGender(d.gender))
      .catch(() => setMessage("Could not load your account. Refresh to retry."));
  }, [token]);

  async function chooseGender(value) {
    const r = await fetch(`${API}/trips/gender`, { method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ gender: value }) });
    if (r.ok) setGender(value);
  }

  async function login(e) {
    e.preventDefault();
    setMessage("Signing in... the first try can take a minute.");
    const form = Object.fromEntries(new FormData(e.target));
    try {
      const r = await fetch(`${API}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!r.ok) return setMessage(r.status === 403 ? (await r.json()).detail : "Wrong email or password");
      const data = await r.json();
      (form.remember ? localStorage : sessionStorage).setItem("token", data.token);
      setToken(data.token);
      setMessage("");
    } catch {
      setMessage("Cannot reach the server");
    }
  }

  if (!user) return <Login onSubmit={login} message={token ? message || "Loading your account..." : message} />;

  const admin = user.role === "admin";
  const [, name, id] = hash.split("/");
  const page = name && name !== "login" ? name : admin ? "admin" : "trips";
  const links = [["trips", "Find Rides", "local_taxi"], ["post", "Post a Ride", "add_circle"], ["rides", "My Rides", "confirmation_number"]];

  let content;
  if (admin) content = <Dashboard token={token} />;
  else if (gender === "unspecified") content = (
    <div className="flex flex-col gap-gutter-md">
      <h1 className="font-headline text-headline-md">Select your gender to continue</h1>
      <p className="text-body-md">It is required for female-only rides and can't be changed later.</p>
      {["female", "male", "other"].map((g) => <button key={g} className="min-h-[48px] rounded border border-light-primary capitalize" onClick={() => chooseGender(g)}>{g}</button>)}
    </div>
  );
  else if (page === "post") content = <PostTrip token={token} />;
  else if (page === "trip") content = <TripDetails key={id} token={token} id={Number(id)} />;
  else if (page === "rides") content = <MyRides token={token} />;
  else content = <TripList token={token} />;

  return (
    <>
      <header className={`sticky top-0 z-10 bg-white border-b border-light-outline-variant`}>
        <div className="max-w-6xl mx-auto px-page-margin py-2 lg:h-16 flex items-center gap-gutter-sm">
          <img src="/logo.png" alt="" className="w-8 h-8" />
          <span className="font-headline text-title-md">Route Mate</span>
          {admin && <span className="rounded bg-light-primary text-light-on-primary text-label-md px-3 py-1">Admin</span>}
          <span className="ml-auto text-label-sm truncate">{user.name}</span>
          <button onClick={() => window.confirm("Are you sure you want to sign out?") && logout()} className="shrink-0 flex items-center gap-1 rounded border border-light-primary text-light-primary text-label-md px-3 py-1">
            <Icon name="logout" />Sign out
          </button>
        </div>
      </header>
      <main className="w-full max-w-md md:max-w-3xl lg:max-w-6xl mx-auto px-page-margin pt-gutter-md pb-32 lg:pb-12 flex flex-col gap-gutter-lg">
        <div className={`flex flex-col gap-gutter-lg w-full mx-auto ${admin || ["trips", "rides"].includes(page) ? "" : page === "post" || page === "trip" ? "lg:max-w-5xl" : "lg:max-w-md"}`}>{content}</div>
      </main>
      {!admin && <nav className="fixed bottom-0 lg:bottom-auto lg:top-0 z-20 inset-x-0 lg:left-1/2 lg:right-auto lg:-translate-x-1/2 bg-white lg:bg-transparent border-t lg:border-t-0 border-light-outline-variant">
        <div className="max-w-md lg:max-w-6xl mx-auto flex items-center">
          {links.map(([key, label, icon]) => (
            <a key={key} href={`#/${key}`} className={`flex-1 lg:flex-none py-gutter-sm lg:h-16 lg:px-4 flex flex-col lg:flex-row lg:gap-2 justify-center items-center whitespace-nowrap text-label-sm lg:text-label-md ${page === key ? "text-light-primary" : "text-light-on-surface-variant"}`}>
              <Icon name={icon} />{label}
            </a>
          ))}
        </div>
      </nav>}
    </>
  );
}
