import { useState } from "react";
import { field, secondary } from "../ui.jsx";

const college = (email) => (email.endsWith("amrita.edu") ? "Amrita" : email.endsWith(".test") ? "Demo" : "Other");

export default function Students({ list, act }) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const found = list.filter((s) => `${s.name} ${s.email} ${s.roll}`.toLowerCase().includes(q.trim().toLowerCase()));
  const pages = Math.max(1, Math.ceil(found.length / 10));
  const current = Math.min(page, pages - 1);

  return (
    <>
      <input className={field} aria-label="Search students" placeholder="Search name, email or college ID" value={q}
        onChange={(e) => { setQ(e.target.value); setPage(0); }} />
      <div className="overflow-x-auto rounded-md border border-light-outline-variant bg-white">
        <table className="w-full min-w-[640px] text-left text-label-md">
          <thead className="bg-light-surface-container-low">
            <tr>{["Name", "College", "Gender", "Reports", "Actions"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr>
          </thead>
          <tbody>
            {found.slice(current * 10, current * 10 + 10).map((s) => (
              <tr key={s.id} className={`border-t border-light-outline-variant ${s.reports > 1 ? "bg-light-error-container" : ""}`}>
                <td className="p-3">{s.name}{s.blocked && " (suspended)"}<br /><span className="text-label-sm">{s.roll || s.email}</span></td>
                <td className="p-3">{s.college || college(s.email)}</td>
                <td className="p-3 capitalize">{s.gender}</td>
                <td className="p-3">{s.reports}{s.reports > 1 && " ⚠️"}</td>
                <td className="p-3">
                  <div className="flex gap-2">
                    <button className={secondary} onClick={() => act(`users/${s.id}/${s.blocked ? "unblock" : "block"}`, `${s.blocked ? "Unsuspend" : "Suspend"} ${s.name}?`)}>
                      {s.blocked ? "Unsuspend" : "Suspend"}
                    </button>
                    <button className={`${secondary} !text-light-error !border-light-error`}
                      onClick={() => act(`users/${s.id}/delete`, `Permanently delete ${s.name}'s account details? This cannot be undone.`)}>
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between text-label-md">
        <button className={secondary} disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</button>
        <span>Page {current + 1} of {pages}</span>
        <button className={secondary} disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</button>
      </div>
    </>
  );
}
