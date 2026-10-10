"use client";
import { useEffect, useState } from "react";
import Nav from "../Nav";

const API = "http://127.0.0.1:8000";

const STRATEGIES: Record<string, string> = {
  steady: "Steady: drops the price by the same amount every round",
  stubborn: "Stubborn: holds the price high, gives in late",
  flexible: "Flexible: drops the price fast at the start",
};

interface ServiceRecord {
  id: string;
  name: string;
  merchant: string;
  list_price: number;
  strategy: string;
}

export default function Seller() {
  const [name, setName] = useState("Hotel room");
  const [merchant, setMerchant] = useState("shop_a");
  const [listPrice, setListPrice] = useState(1000);
  const [floor, setFloor] = useState(700);
  const [strategy, setStrategy] = useState("steady");
  const [msg, setMsg] = useState("");
  const [services, setServices] = useState<ServiceRecord[]>([]);

  async function load() {
    try {
      setServices(await (await fetch(API + "/services")).json());
    } catch (e) {}
  }

  useEffect(() => {
    load();
  }, []);

  async function save() {
    setMsg("");
    const id = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-");
    try {
      const r = await (
        await fetch(API + "/services", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id,
            merchant,
            name,
            list_price: listPrice,
            floor,
            strategy,
          }),
        })
      ).json();
      if (r.ok) {
        setMsg("Listed. Agents can now negotiate for it.");
        load();
      } else {
        setMsg("Not saved: " + r.reason);
      }
    } catch (e) {
      setMsg("Cannot reach the backend. Is it running?");
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <Nav />
        <header className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-400">
            Seller workspace
          </p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Seller</h1>
          <p className="text-sm text-slate-400">
            List a service and set the rules your agent-facing offer will follow.
          </p>
        </header>

        <section className="space-y-6 rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-sm sm:p-6">
          <div>
            <h2 className="text-lg font-semibold">List a service</h2>
            <p className="mt-1 text-sm leading-6 text-slate-400">
              Set a public asking price and choose how your service negotiates with buyer agents.
            </p>
          </div>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Service name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 outline-none transition-colors duration-200 placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Shop</span>
            <select
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 outline-none transition-colors duration-200 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
            >
              <option value="shop_a">shop_a (allowed in the demo box)</option>
              <option value="shop_b">shop_b (not allowed, payments get blocked)</option>
            </select>
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-sm font-medium text-slate-300">Listed price (₹)</span>
              <input
                type="number"
                value={listPrice}
                onChange={(e) => setListPrice(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 font-mono text-sm tabular-nums text-slate-100 outline-none transition-colors duration-200 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-300">Secret minimum (₹)</span>
              <input
                type="number"
                value={floor}
                onChange={(e) => setFloor(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 font-mono text-sm tabular-nums text-slate-100 outline-none transition-colors duration-200 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
              />
              <span className="mt-1.5 block text-xs leading-5 text-slate-400">
                Buyers never see this amount. It stays private and sets the lowest price you&apos;ll accept.
              </span>
            </label>
          </div>

          <fieldset>
            <legend className="text-sm font-medium text-slate-300">Bargaining style</legend>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {Object.keys(STRATEGIES).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setStrategy(k)}
                  aria-pressed={strategy === k}
                  className={
                    "group rounded-xl border p-4 text-left transition-colors duration-200 hover:border-teal-400/70 hover:bg-teal-500/[0.08] focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400 disabled:cursor-not-allowed disabled:opacity-40 " +
                    (strategy === k
                      ? "border-teal-500/50 bg-teal-500/[0.08] ring-1 ring-teal-500/20"
                      : "border-slate-700 bg-slate-950 hover:border-slate-600 hover:bg-slate-800/60")
                  }
                >
                  <span className={
                    "flex h-9 w-9 items-center justify-center rounded-lg " +
                    (strategy === k ? "bg-teal-500/15 text-teal-300" : "bg-slate-800 text-slate-400 group-hover:text-slate-200")
                  }>
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                      {k === "steady" ? (
                        <>
                          <path d="M4 18h16M6 15l4-4 3 2 5-6" />
                          <path d="M15 7h3v3" />
                        </>
                      ) : k === "stubborn" ? (
                        <>
                          <path d="M5 18h14M6 14h12M8 10h8M10 6h4" />
                          <path d="M12 3v3" />
                        </>
                      ) : (
                        <>
                          <path d="M5 5h14M7 9h10M9 13h6M11 17h2" />
                          <path d="m9 19 3 3 3-3" />
                        </>
                      )}
                    </svg>
                  </span>
                  <span className="mt-3 block text-sm font-semibold capitalize text-slate-100">{k}</span>
                  <span className="mt-1 block text-xs leading-5 text-slate-400">
                    {STRATEGIES[k].split(": ")[1]}
                  </span>
                  {strategy === k && (
                    <span className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-medium text-teal-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />
                      Selected
                    </span>
                  )}
                </button>
              ))}
            </div>
          </fieldset>

          <button
            onClick={save}
            className="rounded-lg bg-teal-500 px-4 py-2.5 text-sm font-medium text-slate-950 transition-colors duration-200 hover:bg-teal-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            List service
          </button>
          {msg && (
            <div
              role="status"
              className={
                "flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm " +
                (msg.startsWith("Listed.")
                  ? "border-emerald-500/20 bg-emerald-500/[0.07] text-emerald-200"
                  : "border-rose-500/20 bg-rose-500/[0.07] text-rose-200") +
                " transition-colors duration-200"
              }
            >
              {msg.startsWith("Listed.") ? (
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="mt-0.5 h-4 w-4 shrink-0" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m5 12 4.5 4.5L19 7" />
                </svg>
              ) : (
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="mt-0.5 h-4 w-4 shrink-0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 8v4m0 4h.01" />
                </svg>
              )}
              <span>{msg}</span>
            </div>
          )}
        </section>

        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Listed services</h2>
              <p className="mt-1 text-sm text-slate-400">Services available for agent negotiation.</p>
            </div>
            <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-300">
              {services.length} {services.length === 1 ? "service" : "services"}
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {services.length === 0 && (
              <div className="col-span-full rounded-xl border border-dashed border-slate-700 bg-slate-900/60 px-5 py-9 text-center">
                <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-slate-400">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 7h16v13H4zM8 7V4h8v3M8 12h8m-8 4h5" />
                  </svg>
                </span>
                <p className="mt-3 text-sm font-medium text-slate-200">No services listed yet</p>
                <p className="mt-1 text-sm text-slate-400">Add your first service using the form above.</p>
              </div>
            )}
            {services.map((s) => (
              <article key={s.id} className="group overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-sm transition-colors duration-200 hover:border-slate-700 hover:bg-slate-900/90">
                <div className="flex h-24 items-center justify-center border-b border-slate-800 bg-gradient-to-br from-slate-800/80 via-slate-900 to-slate-950">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900/80 text-teal-300 shadow-sm transition group-hover:border-teal-500/30 group-hover:text-teal-200">
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-6 w-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 20V8l8-5 8 5v12H4Z" />
                      <path d="M9 20v-7h6v7M8 9h.01M16 9h.01" />
                    </svg>
                  </span>
                </div>
                <div className="space-y-4 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate font-semibold text-slate-100">{s.name}</h3>
                      <p className="mt-1 text-xs text-slate-400">Shop · <span className="font-mono text-slate-300">{s.merchant}</span></p>
                    </div>
                    <span className="shrink-0 rounded-full border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-medium capitalize text-slate-300">
                      {s.strategy}
                    </span>
                  </div>
                  <div className="flex items-end justify-between border-t border-slate-800 pt-3">
                    <span className="text-xs text-slate-400">Listed price</span>
                    <span className="font-mono text-lg font-semibold tabular-nums text-slate-100">₹{s.list_price}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}