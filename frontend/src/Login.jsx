import { useState } from "react";
import Signup from "./Signup.jsx";

function Icon({ name, className = "" }) {
  return (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
      {name}
    </span>
  );
}

const field =
  "w-full min-h-[52px] rounded border-light-outline-variant bg-white text-body-lg focus:border-light-primary focus:ring-light-primary";

export default function Login({ onSubmit, message }) {
  const [signup, setSignup] = useState(false);
  const [admin, setAdmin] = useState(false);
  if (signup) return <Signup onBack={() => setSignup(false)} />;

  return (
    <main className="login min-h-screen w-full max-w-md mx-auto px-page-margin pt-gutter-xl pb-gutter-lg flex flex-col justify-between gap-gutter-xl">
      <header className="flex flex-col gap-gutter-lg pt-gutter-md">
        <button type="button" onClick={() => setAdmin(!admin)}
          className="self-end min-h-[40px] px-gutter-md rounded border border-light-primary text-light-primary bg-white text-label-md">
          {admin ? "Student sign in" : "Admin"}
        </button>
        <div className="flex items-center gap-gutter-sm">
          <div className="w-11 h-11 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
            <Icon name="local_taxi" className="text-[24px]" />
          </div>
          <span className="font-headline text-headline-md tracking-tight">Route Mate</span>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <h1 className="font-display text-display-lg-mobile text-balance">
            Split rides to the airport &amp; station
          </h1>
          <p className="text-body-lg text-light-on-surface-variant text-pretty">
            Share cabs with fellow students heading to the same terminal or train platform.
          </p>
        </div>

        <div className="w-full rounded-md bg-white border border-light-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <Icon name="school" className="text-[18px] text-light-primary" />
            <span className="text-label-md">Campus</span>
          </div>
          <div className="flex-1 border-t border-dashed border-light-outline-variant" />
          <div className="flex items-center gap-gutter-sm">
            <Icon name="flight_takeoff" className="text-[18px] text-light-primary" />
            <Icon name="train" className="text-[18px] text-light-primary" />
            <span className="text-label-md">Terminal / Station</span>
          </div>
        </div>
      </header>

      <form key={admin ? "admin" : "student"} onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
        {admin && <h2 className="font-headline text-headline-md">Admin sign in</h2>}
        <input name="email" type="email" defaultValue={admin ? "admin@demo.test" : ""} placeholder="Email" aria-label="Email" autoComplete="username" className={field} required />
        <input name="password" type="password" placeholder="Password" aria-label="Password" autoComplete="current-password" className={field} required />
        <button className="w-full min-h-[56px] rounded bg-light-primary text-light-on-primary text-label-lg hover:bg-light-primary-container">
          {admin ? "Sign in as admin" : "Sign in"}
        </button>
        <button type="button" onClick={() => setSignup(true)} className="underline text-label-md">
          New student? Create an account
        </button>
        <p role="status" className="text-center text-body-md text-light-on-surface-variant">{message}</p>
      </form>
    </main>
  );
}
