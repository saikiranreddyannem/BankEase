import { useState, useEffect, createContext, useContext } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, NavLink, Routes, Route, Navigate } from "react-router-dom";
import {
  LayoutDashboard,
  ArrowRightLeft,
  UserRound,
  LogOut,
  ArrowUpRight,
  Landmark,
  ShieldCheck,
} from "lucide-react";
import "@fontsource-variable/manrope/index.css";
import "./styles.css";
import { request } from "./api";
import Customer from "./Customer";
import Admin from "./Admin";

const Session = createContext(null);
const fields = {
  first_name: "First name",
  last_name: "Last name",
  phone_number: "Phone (10–15 digits)",
  address: "Address",
  city: "City",
  state: "State",
  postal_code: "PIN code (6 digits)",
};
function Details({ values = {} }) {
  return Object.entries(fields).map(([key, label]) => (
    <label key={key}>
      {label}
      <input
        required
        name={key}
        defaultValue={values[key]}
        maxLength={key.includes("name") ? 50 : 100}
        pattern={
          key === "phone_number"
            ? "[0-9]{10,15}"
            : key === "postal_code"
              ? "[0-9]{6}"
              : undefined
        }
      />
    </label>
  ));
}
function Password({ label = "Password", name = "password", current = false }) {
  return (
    <label>
      {label}
      <input
        name={name}
        type="password"
        required
        minLength={current ? 1 : 10}
        maxLength={72}
        autoComplete={current ? "current-password" : "new-password"}
        placeholder={current ? "Your password" : "At least 10 characters"}
      />
    </label>
  );
}
function Brand() {
  return (
    <div className="brand">
      <img width="40" height="40" src="/mark.svg" alt="" />
      BankEase
    </div>
  );
}
function Form({ submit, children, caption, grid = false }) {
  const [busy, set] = useState(false),
    [msg, notify] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        set(true);
        notify("");
        try {
          notify(
            (await submit(Object.fromEntries(new FormData(e.currentTarget)))) ||
              "",
          );
        } catch (err) {
          notify(err.message);
        } finally {
          set(false);
        }
      }}
    >
      <div className={grid ? "pair" : "stack"}>{children}</div>
      {msg && <p role="status">{msg}</p>}
      <button disabled={busy} className="primary">
        {busy ? "Please wait…" : caption} <ArrowUpRight size={18} />
      </button>
    </form>
  );
}
function Access() {
  const [register, set] = useState(false);
  const { refresh } = useContext(Session);
  async function submit({ email, password, dob, ...profile }) {
    if (register) await request("/register", { email, password, dob, profile });
    await request("/login", new URLSearchParams({ email, password }));
    window.location.hash = "/";
    await refresh();
  }
  return (
    <main className="auth">
      <div className="intro">
        <Brand />
        <div>
          <div className="overline">Personal banking simulator</div>
          <h1>
            Banking, <br />
            <em>made simple.</em>
          </h1>
          <p>
            Practice managing accounts, moving money and reading statements with
            virtual rupees.
          </p>
        </div>
        <div className="art" aria-hidden="true">
          <svg viewBox="0 0 600 360">
            {Array.from({ length: 37 }, (_, i) => (
              <path
                key={i}
                d={`M-40 ${100 + i * 6} C190 ${520 - i * 9},330 ${-150 + i * 12},650 ${90 + i * 4}`}
                stroke="currentColor"
                fill="none"
              />
            ))}
          </svg>
        </div>
        <small>
          <ShieldCheck size={18} /> Simulation only • No real money
        </small>
      </div>
      <section>
        <div className="box">
          <div className="overline">BankEase / Sandbox</div>
          <h2>{register ? "Create your profile" : "Welcome back"}</h2>
          <p>
            {register
              ? "Use fictional details and a unique demo password."
              : "Sign in to your practice account."}
          </p>
          <Form
            key={register}
            submit={submit}
            grid={register}
            caption={register ? "Create account" : "Sign in"}
          >
            <label>
              Email address
              <input
                name="email"
                type="email"
                required
                autoComplete="username"
                placeholder="name@example.com"
              />
            </label>
            <Password current={!register} />
            {register && (
              <>
                <Details />
                <label>
                  Date of birth
                  <input
                    type="date"
                    required
                    name="dob"
                    max={new Date(Date.now() - 86400000)
                      .toISOString()
                      .slice(0, 10)}
                  />
                </label>
              </>
            )}
          </Form>
          <button className="text" onClick={() => set(!register)}>
            {register
              ? "Already registered? Sign in"
              : "New to BankEase? Create an account"}
          </button>
        </div>
      </section>
    </main>
  );
}
function Profile() {
  const { user, refresh } = useContext(Session);
  return (
    <>
      <h2>My profile</h2>
      <div className="columns">
        <section className="panel">
          <h3>{user.email}</h3>
          {user.role === "CUSTOMER" && (
            <Form
              grid
              caption="Save changes"
              submit={async (body) => {
                await request("/profile", body, "put");
                await refresh();
                return "Profile updated.";
              }}
            >
              <Details values={user} />
            </Form>
          )}
        </section>
        <section className="panel">
          <h3>Security</h3>
          <p>Sign in again after changing your password.</p>
          <Form
            caption="Change password"
            submit={async (body) => {
              await request("/password", body, "put");
              await refresh();
            }}
          >
            <Password current name="current" label="Current password" />
            <Password name="replacement" label="New password" />
          </Form>
        </section>
      </div>
    </>
  );
}
function App() {
  const [user, set] = useState(null),
    [error, notify] = useState("");

  async function refresh() {
    notify("");
    set(await request("/session"));
  }
  useEffect(() => {
    const expire = () => set({});
    window.addEventListener("expired", expire);
    refresh().catch((e) => notify(e.message));
    return () => window.removeEventListener("expired", expire);
  }, []);
  const value = { user, refresh },
    admin = user?.role === "ADMIN";
  if (!user)
    return (
      <main className="loading">
        <Brand />
        {error ? (
          <button onClick={() => window.location.reload()}>
            Service unavailable · Retry
          </button>
        ) : (
          "Connecting…"
        )}
      </main>
    );
  const nav = [
    ["/", admin ? "Administration" : "Overview", LayoutDashboard],
    ...(admin ? [] : [["/history", "Transactions", ArrowRightLeft]]),
    ["/profile", "My profile", UserRound],
  ];
  return (
    <Session.Provider value={value}>
      {!user.role ? (
        <Access />
      ) : (
        <div className="shell">
          <aside>
            <Brand />
            <nav>
              {nav.map(([path, label, Icon]) => (
                <NavLink key={path} to={path}>
                  <Icon size={19} />
                  {label}
                </NavLink>
              ))}
            </nav>
            <button
              className="exit"
              onClick={() =>
                request("/logout", {})
                  .then(() => {
                    set({});
                    window.location.hash = "/";
                  })
                  .catch((e) => notify(e.message))
              }
            >
              <LogOut size={18} />
              Sign out
            </button>
          </aside>
          <main className="workspace">
            <header>
              <small>
                <Landmark size={17} /> Virtual INR • Practice only
              </small>
              <b>{user.first_name || "Administrator"}</b>
            </header>
            {error && <p role="alert">{error}</p>}
            <Routes>
              <Route path="/profile" element={<Profile />} />
              <Route
                path="/"
                element={admin ? <Admin /> : <Customer user={user} />}
              />
              {!admin && (
                <Route
                  path="/history"
                  element={<Customer user={user} history />}
                />
              )}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      )}
    </Session.Provider>
  );
}
createRoot(document.getElementById("root")).render(
  <HashRouter>
    <App />
  </HashRouter>,
);
