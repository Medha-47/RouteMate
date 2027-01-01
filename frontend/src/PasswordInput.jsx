import { useState } from "react";

export default function PasswordInput({ className = "", ...props }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={show ? "text" : "password"} className={`${className} pr-14`} />
      <button type="button" className="absolute inset-y-0 right-0 w-12" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow(!show)}>
        {show ? "🙈" : "👁"}
      </button>
    </div>
  );
}
