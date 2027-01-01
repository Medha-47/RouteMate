import PasswordInput from "../PasswordInput.jsx";
import { useState } from "react";
import { Status, card, field, primary, secondary, useApi } from "../ui.jsx";

export default function Admins({ token }) {
  const { data, message, setMessage, send } = useApi(token, "/admin/admins");
  const [open, setOpen] = useState(false);

  async function create(e) {
    e.preventDefault();
    const { confirm, ...body } = Object.fromEntries(new FormData(e.target));
    if (body.password !== confirm) return setMessage("Passwords do not match");
    if (await send("/admin/admins", "Admin created", body)) setOpen(false);
  }

  return (
    <div className="flex flex-col gap-gutter-md w-full max-w-2xl">
      <button className={primary} onClick={() => setOpen(true)}>+ Add New Admin</button>
      <Status message={message} />
      {open && (
        <form onSubmit={create} className={card}>
          <input name="name" className={field} placeholder="Full name" aria-label="Full name" minLength="2" required />
          <input name="email" type="email" className={field} placeholder="Email ID" aria-label="Email ID" required />
          <PasswordInput name="password" className={field} placeholder="Password (8+ characters)" aria-label="Password" minLength="8" autoComplete="new-password" required />
          <PasswordInput name="confirm" className={field} placeholder="Confirm password" aria-label="Confirm password" autoComplete="new-password" required />
          <div className="grid grid-cols-2 gap-gutter-sm">
            <button type="button" className={secondary} onClick={() => setOpen(false)}>Cancel</button>
            <button className={primary}>Create Admin</button>
          </div>
        </form>
      )}
      {data?.map((a) => (
        <div key={a.id} className={`${card} break-words`}>
          <p><b>{a.name}</b>{!a.active && " (deactivated)"}<br />{a.email}</p>
          <button className={secondary} onClick={() => window.confirm(`${a.active ? "Deactivate" : "Activate"} ${a.name}?`) && send(`/admin/admins/${a.id}/${a.active ? "deactivate" : "activate"}`, "Done")}>
            {a.active ? "Deactivate" : "Activate"}
          </button>
        </div>
      ))}
    </div>
  );
}
