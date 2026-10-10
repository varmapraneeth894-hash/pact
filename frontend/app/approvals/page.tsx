"use client";
import { useEffect, useState } from "react";
import Nav from "../Nav";

const API = "http://127.0.0.1:8000";

interface ApprovalRecord {
  id: number;
  agent: string;
  merchant: string;
  amount: number;
  box: string;
  status: string;
}

export default function Approvals() {
  const [items, setItems] = useState<ApprovalRecord[]>([]);

  async function load() {
    try {
      const r = await (await fetch(API + "/approvals")).json();
      setItems(r);
    } catch (e) {}
  }

  async function decide(id: number, approve: boolean) {
    await fetch(API + "/approvals/" + id + "/decide", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ approve }),
    });
    load();
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, []);

  const pending = items.filter((i) => i.status === "pending");
  const done = items.filter((i) => i.status !== "pending");

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <Nav />
        <header className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-400">
            Human oversight
          </p>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Approvals</h1>
              <p className="mt-1 text-sm text-slate-400">
                Review agent payment requests and decide what happens next.
              </p>
            </div>
            <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300">
              {pending.length} awaiting review
            </span>
          </div>
        </header>

        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Waiting for a human</h2>
            <p className="mt-1 text-sm text-slate-400">
              These payments need a decision before the agent can proceed.
            </p>
          </div>
          <div className="space-y-3">
            {pending.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/60 px-5 py-10 text-center">
                <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-emerald-500/20 bg-emerald-500/10 text-emerald-300">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m5 12 4.5 4.5L19 7" />
                  </svg>
                </span>
                <p className="mt-3 text-sm font-medium text-slate-200">
                  No payments waiting for a human
                </p>
                <p className="mt-1 text-sm text-slate-400">
                  New requests that need your approval will show up here.
                </p>
              </div>
            )}
            {pending.map((i) => (
              <article key={i.id} className="overflow-hidden rounded-xl border border-amber-500/20 bg-slate-900 shadow-sm transition-colors duration-200">
                <div className="border-b border-slate-800 px-4 py-3 sm:px-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-amber-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                      Approval required
                    </span>
                    <span className="font-mono text-xs tabular-nums text-slate-400">REQUEST #{i.id}</span>
                  </div>
                </div>
                <div className="grid gap-5 p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                  <div className="min-w-0">
                    <p className="text-sm text-slate-400">
                      <span className="font-medium text-slate-100">{i.agent}</span>
                      <span> requests a payment to </span>
                      <span className="font-medium text-slate-100">{i.merchant}</span>
                    </p>
                    <p className="mt-3 font-mono text-3xl font-semibold tracking-tight tabular-nums text-slate-50">
                      ₹{i.amount}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-400">
                      <span>
                        Box <span className="ml-1 font-mono text-slate-300">{i.box}</span>
                      </span>
                      <span>
                        Request <span className="ml-1 font-mono tabular-nums text-slate-300">#{i.id}</span>
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:flex">
                    <button
                      onClick={() => decide(i.id, true)}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-emerald-400/20 bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-sm transition-colors duration-200 hover:bg-emerald-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-300 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m5 12 4.5 4.5L19 7" />
                      </svg>
                      Approve
                    </button>
                    <button
                      onClick={() => decide(i.id, false)}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-5 py-2.5 text-sm font-semibold text-rose-200 transition-colors duration-200 hover:bg-rose-500/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-400 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                        <path d="m7 7 10 10M17 7 7 17" />
                      </svg>
                      Reject
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Decided</h2>
            <p className="mt-1 text-sm text-slate-400">A record of recently reviewed payment requests.</p>
          </div>
          <div className="space-y-2">
            {done.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-800 bg-slate-900/40 px-4 py-6 text-center text-sm text-slate-400">
                Decisions will appear here once a request has been reviewed.
              </div>
            )}
            {done.map((i) => (
              <article key={i.id} className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-200">
                    <span className="font-mono text-xs tabular-nums text-slate-400">#{i.id}</span>
                    <span className="px-2 text-slate-500">·</span>
                    {i.agent}
                    <span className="px-2 text-slate-500">→</span>
                    {i.merchant}
                  </p>
                  <p className="mt-1 font-mono text-sm tabular-nums text-slate-400">₹{i.amount}</p>
                </div>
                <span
                  className={
                    "inline-flex w-fit items-center gap-2 rounded-full px-2.5 py-1 text-xs font-medium transition-colors duration-200 " +
                    (i.status === "approved"
                      ? "bg-emerald-500/10 text-emerald-300"
                      : i.status === "rejected"
                      ? "bg-rose-500/10 text-rose-300"
                      : "bg-slate-800 text-slate-300")
                  }
                >
                  <span className={"h-1.5 w-1.5 rounded-full " + (i.status === "approved" ? "bg-emerald-400" : i.status === "rejected" ? "bg-rose-400" : "bg-slate-400")} />
                  {i.status}
                </span>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}