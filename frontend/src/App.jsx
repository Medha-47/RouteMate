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
      <main>
        <h1>Route Mate</h1>
        <p>Welcome, {user.name}</p>
        <button onClick={logout}>Sign out</button>
        <Trips token={token} />
      </main>
    );

  return (
    <main>
      <h1>Route Mate</h1>
      <form onSubmit={login}>
        <input name="email" type="email" placeholder="Email" required />
        <input name="password" type="password" placeholder="Password" required />
        <button>Sign in</button>
      </form>
      <p>{message}</p>
    </main>
  );
}
