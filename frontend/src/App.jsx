import Admin from "./Admin.jsx";
import Login from "./Login.jsx";
import { useEffect, useState } from "react";
import Trips from "./Trips.jsx";

const API = import.meta.env.VITE_API_URL;

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("token"));
  const [user, setUser] = useState(null);
  const [message, setMessage] = useState("");

  function logout() {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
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
      localStorage.setItem("token", data.token);
      setToken(data.token);
      setMessage("");
    } catch {
      setMessage("Cannot reach the server");
    }
  }

  if (user)
    return (
      <main className="w-full max-w-md mx-auto p-page-margin flex flex-col gap-gutter-lg">
        <header className="flex items-center justify-between gap-gutter-md">
          <div>
            <h1 className="font-headline text-headline-md">Route Mate</h1>
            <p className="text-label-sm text-light-on-surface-variant">Signed in as {user.name}</p>
          </div>
          <button onClick={logout} className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant bg-white text-label-md">
            Sign out
          </button>
        </header>
        {user.role === "admin" && <div className="legacy"><Admin token={token} /></div>}
        <Trips token={token} />
      </main>
    );

  return <Login onSubmit={login} message={message} />;
}
