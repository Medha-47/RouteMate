import { useEffect, useRef, useState } from "react";

export default function GoogleLogin({ onToken }) {
  const box = useRef(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.onload = () => {
      window.google.accounts.id.initialize({
        client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
        callback: async ({ credential }) => {
          const r = await fetch(`${import.meta.env.VITE_API_URL}/auth/google`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ credential }),
          });
          const data = await r.json();
          if (r.ok) onToken(data.token);
          else setMessage(data.detail);
        },
      });
      window.google.accounts.id.renderButton(box.current, { size: "large" });
    };
    document.body.appendChild(script);
    return () => script.remove();
  }, []);

  return (<><div ref={box}></div><p>{message}</p></>);
}
