import { useEffect, useState } from "react";
import Login from "./Login.jsx";
import Admin from "./pages/Admin.jsx";
import Match from "./pages/Match.jsx";
import MyRides from "./pages/MyRides.jsx";
import PostTrip from "./pages/PostTrip.jsx";
import TripDetails from "./pages/TripDetails.jsx";
import TripList from "./pages/TripList.jsx";
import { Icon, go } from "./ui.jsx";

const API = import.meta.env.VITE_API_URL;

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("token") || sessionStorage.getItem("token"));
  const [user, setUser] = useState(null);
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
      .catch(() => setMessage("Could not load your account. Refresh to retry."));
  }, [token]);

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
      if (!r.ok) return setMessage("Wrong email or password");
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
  const links = [["trips", "Trips", "local_taxi"], ["post", "Post", "add_circle"], ["match", "On my way", "route"], ["rides", "My rides", "list"]];
  if (admin) links.push(["admin", "Admin", "shield"]);

  let content;
  if (page === "post") content = <PostTrip token={token} />;
  else if (page === "trip") content = <TripDetails key={id} token={token} id={Number(id)} />;
  else if (page === "match") content = <Match token={token} />;
  else if (page === "rides") content = <MyRides token={token} />;
  else if (page === "admin" && admin) content = <Admin token={token} />;
  else content = <TripList token={token} />;

  return (
    <>
      <main className="w-full max-w-md md:max-w-3xl lg:max-w-6xl mx-auto p-page-margin pb-32 lg:pt-24 lg:pb-12 flex flex-col gap-gutter-lg">
        <div className="flex justify-between items-center text-label-sm">
          <span>Signed in as {user.name}</span>
          <div className="flex items-center gap-gutter-md">
            {admin && (
              <button onClick={() => go("admin")} className="min-h-[40px] px-gutter-md rounded bg-light-primary text-light-on-primary text-label-md">
                Admin
              </button>
            )}
            <button onClick={logout} className="underline">Sign out</button>
          </div>
        </div>
        <div className={`flex flex-col gap-gutter-lg w-full mx-auto ${["trips", "rides", "admin"].includes(page) ? "" : "lg:max-w-2xl"}`}>{content}</div>
      </main>
      <nav className="fixed bottom-0 lg:bottom-auto lg:top-0 z-20 inset-x-0 bg-white border-t lg:border-t-0 lg:border-b border-light-outline-variant">
        <div className="max-w-md lg:max-w-6xl mx-auto flex items-center">
          <span className="hidden lg:flex items-center gap-gutter-sm mr-auto font-headline text-headline-md"><img src="/logo.png" alt="" className="w-10 h-10" />Route Mate</span>
          {links.map(([key, label, icon]) => (
            <a key={key} href={`#/${key}`} className={`flex-1 lg:flex-none lg:px-6 py-gutter-sm flex flex-col items-center text-label-sm ${page === key ? "text-light-primary" : "text-light-on-surface-variant"}`}>
              <Icon name={icon} />{label}
            </a>
          ))}
        </div>
      </nav>
    </>
  );
}
