import { useState } from "react";
import Forgot from "./Forgot.jsx";
import Signup from "./Signup.jsx";

const field =
  "w-full min-h-[52px] rounded border-light-outline-variant bg-white text-body-lg focus:border-light-primary focus:ring-light-primary";

export default function Login({ onSubmit, message }) {
  const [signup, setSignup] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [show, setShow] = useState(false);
  const [forgot, setForgot] = useState(false);
  if (signup) return <Signup onBack={() => setSignup(false)} />;
  if (forgot) return <Forgot onBack={() => setForgot(false)} />;

  function submit(e) {
    const id = e.target.elements.email;
    if (!id.value.includes("@")) id.value = `${id.value.trim()}@av.students.amrita.edu`;
    onSubmit(e);
  }

  return (
    <main className="login min-h-screen w-full max-w-md lg:max-w-6xl mx-auto p-page-margin flex flex-col justify-center gap-gutter-xl lg:grid lg:grid-cols-2 lg:items-center lg:gap-20">
      <header className="flex flex-col gap-gutter-lg">
        <div className="flex items-center gap-gutter-sm">
          <img src="/logo.png" alt="" className="w-14 h-14 rounded" />
          <span className="font-headline text-headline-md">Route Mate</span>
        </div>
        <h1 className="font-display text-display-lg-mobile lg:text-6xl lg:font-bold">Same Plans? Share the Ride!!!</h1>
        <p className="text-body-lg lg:text-xl text-light-on-surface-variant">
          Find your campus crew heading your way. Split the fare, meet new people and make every journey better.
        </p>
        <div className="rounded-md bg-white border border-light-outline-variant p-gutter-md flex items-center gap-gutter-sm text-label-md">
          <span>🎓 Campus</span>
          <span className="flex-1 border-t border-dashed border-light-outline" />
          <span>📍 Your Destination</span>
        </div>
        <ul className="hidden lg:flex flex-col gap-gutter-sm text-body-lg">
          <li>💸 Split travel costs</li><li>🤝 Ride with fellow students</li><li>📍 Find rides going your way</li>
        </ul>
      </header>

      <form key={admin ? "admin" : "student"} onSubmit={submit} className="flex flex-col gap-gutter-md lg:bg-white lg:border lg:border-light-outline-variant lg:rounded-lg lg:p-10">
        <button type="button" onClick={() => setAdmin(!admin)} className="self-end min-h-[40px] px-gutter-md rounded border border-light-primary text-light-primary text-label-md">
          {admin ? "Student sign in" : "Admin"}
        </button>
        {admin && <h2 className="font-headline text-headline-md">Admin sign in</h2>}
        <label className="text-label-md">Student ID / College Email
          <input name="email" defaultValue={admin ? "admin@demo.test" : ""} placeholder="Enter your student ID or email" autoComplete="username" className={field} required />
        </label>
        <label className="text-label-md">Password
          <span className="relative block">
            <input name="password" type={show ? "text" : "password"} placeholder="Enter your password" autoComplete="current-password" className={field + " pr-14"} required />
            <button type="button" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow(!show)} className="absolute right-0 top-0 h-full w-12">
              {show ? "🙈" : "👁"}
            </button>
          </span>
        </label>
        <div className="flex justify-between text-label-md">
          <label className="flex items-center gap-gutter-xs"><input type="checkbox" name="remember" />Remember me</label>
          <button type="button" className="underline" onClick={() => setForgot(true)}>Forgot password?</button>
        </div>
        <button className="min-h-[56px] rounded bg-light-primary text-light-on-primary text-label-lg hover:bg-light-primary-container">Hop In →</button>
        <p className="text-center text-label-md">🛡️ Campus verified. Student trusted.</p>
        <button type="button" onClick={() => setSignup(true)} className="underline text-label-md">New to RouteMate? Join the crew →</button>
        <p role="status" className="whitespace-pre-line text-center text-body-md text-light-on-surface-variant">{message}</p>
        <ul className="lg:hidden text-center text-body-md"><li>💸 Split travel costs</li><li>🤝 Ride with fellow students</li><li>📍 Find rides going your way</li></ul>
      </form>
    </main>
  );
}
