import { useState } from "react";
import Admin from "./Admin.jsx";
import Admins from "./Admins.jsx";
import Students from "./Students.jsx";
import { Status, card, field, primary, secondary, useApi, when } from "../ui.jsx";

export default function Dashboard({ token }) {
  const { data, message, send } = useApi(token, "/admin/dashboard");
  const [tab, setTab] = useState("Overview");
  const [q, setQ] = useState("");
  const has = (text) => text.toLowerCase().includes(q.toLowerCase());
  const act = (path, question) => window.confirm(question) && send(`/admin/${path}`, "Done");

  return (
    <>
      <h1 className="font-headline text-headline-md">Admin dashboard</h1>
      <div className="flex flex-wrap gap-gutter-sm">
        {["Overview", "Students", "Admins", "Rides", "Reports", "Activity"].map((name) => (
          <button key={name} className={name === tab ? `${primary} px-4` : `${secondary} px-4`} onClick={() => { setTab(name); setQ(""); }}>{name}</button>
        ))}
      </div>
      <Status message={message} />
      {tab === "Reports" && <Admin token={token} />}
      {tab === "Students" && data && <Students list={data.students} act={act} />}
      {tab === "Admins" && <Admins token={token} />}
      {tab === "Rides" && <input aria-label="Search" placeholder="Search host or destination" className={field} value={q} onChange={(e) => setQ(e.target.value)} />}
      <div className="grid gap-gutter-md md:grid-cols-2 lg:grid-cols-3 items-start">
        {tab === "Overview" && data && Object.entries(data.stats).map(([name, n]) => (
          <div key={name} className={card}><p className="text-label-md">{name}</p><p className="font-headline text-headline-lg">{n}</p></div>
        ))}
        {tab === "Rides" && data?.rides.filter((r) => has(`${r.host} ${r.route}`)).map((r) => (
          <article key={r.id} className={`${card} break-words`}>
            <h2 className="font-title text-title-md">{r.route}</h2>
            <p className="text-label-md">{when(r.departs_at)} · {r.state}<br />Host: {r.host}<br />Passengers: {r.passengers.join(", ") || "none"}</p>
            {r.state === "active" && <button className={secondary} onClick={() => act(`trips/${r.id}/cancel`, "Cancel this ride?")}>Cancel ride</button>}
          </article>
        ))}
        {tab === "Activity" && data?.logs.map((l) => <p key={l.id} className={card}>{l.by}: {l.action}<br />{when(l.at)}</p>)}
      </div>
    </>
  );
}
