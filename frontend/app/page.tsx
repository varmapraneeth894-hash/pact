"use client";
import { useEffect, useState } from "react";
import Nav from "./Nav";

const API = "http://127.0.0.1:8000";

interface AlertRecord {
  agent: string;
  type: string;
  detail: string;
}

type LedgerRow = [number, string];

interface LedgerEvent {
  event?: string;
  decision?: string;
  result?: string;
  agent?: string;
  amount?: number;
}

interface AnchorRecord {
  id: number;
  ledger_id: number;
  hash: string;
  mode: string;
  explorer_url?: string;
  note?: string;
}

interface AnchorCheckResult {
  id: number;
  ledger_id: number;
  status: string;
  compared_with: string;
}

interface AnchorCheck {
  count: number;
  ok: boolean;
  results: AnchorCheckResult[];
}

export default function Home() {
  const [valid, setValid] = useState<boolean | null>(null);
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [anchors, setAnchors] = useState<AnchorRecord[]>([]);
  const [anchorBusy, setAnchorBusy] = useState(false);
  const [anchorMsg, setAnchorMsg] = useState("");
  const [check, setCheck] = useState<AnchorCheck | null>(null);

  async function load() {
    try {
      const v = await (await fetch(API + "/verify")).json();
      const a = await (await fetch(API + "/alerts")).json();
      const l = await (await fetch(API + "/ledger")).json();
      const an = await (await fetch(API + "/anchors")).json();
      setValid(v.valid);
      setAlerts(a.alerts);
      setLedger(l.reverse());
      setAnchors(an);
    } catch (e) {
      setValid(null);
    }
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, []);

  async function doAnchor() {
    setAnchorBusy(true);
    setAnchorMsg("");
    try {
      const r = await (await fetch(API + "/anchor", { method: "POST" })).json();
      if (r.ok) {
        setAnchorMsg(
          r.mode === "chain"
            ? "Anchored on the blockchain."
            : "Saved locally only: " + (r.note || "no wallet coins yet") + "."
        );
      } else {
        setAnchorMsg(r.reason || "Could not anchor.");
      }
      setCheck(null);
      load();
    } catch (e) {
      setAnchorMsg("Cannot reach the backend.");
    }
    setAnchorBusy(false);
  }

  async function doCheck() {
    try {
      setCheck(await (await fetch(API + "/anchors/check")).json());
    } catch (e) {
      setAnchorMsg("Cannot reach the backend.");
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <Nav />
        <header className="space-y-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-400">
                Trust &amp; control
              </p>
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                PACT: Agent Commerce Control
              </h1>
              <p className="text-sm text-slate-400">
                A clear view of agent activity, policy alerts, and log integrity.
              </p>
            </div>
            <div
              className={
                "inline-flex w-fit items-center gap-3 rounded-xl border px-5 py-3 shadow-sm transition-colors duration-200 " +
                (valid === null
                  ? "border-slate-700 bg-slate-900 text-slate-300"
                  : valid
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-rose-500/40 bg-rose-500/10 text-rose-300")
              }
              role="status"
              aria-live="polite"
            >
              <span
                className={
                  "flex h-9 w-9 items-center justify-center rounded-full " +
                  (valid === null
                    ? "bg-slate-800 text-slate-400"
                    : valid
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "bg-rose-500/15 text-rose-400")
                }
              >
                {valid === null ? (
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                    <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.8" />
                    <path d="M12 8v4m0 4h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                ) : valid ? (
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                    <path d="m5 12 4.5 4.5L19 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : (
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                    <path d="M12 3 21 20H3L12 3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                    <path d="M12 9v4m0 3h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                )}
              </span>
              <span>
                <span className="block text-[11px] font-semibold uppercase tracking-wider">
                  Log integrity
                </span>
                <span className="block text-base font-semibold">
                  {valid === null ? "Backend offline" : valid ? "Log intact" : "LOG TAMPERED"}
                </span>
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 shadow-sm">
              <p className="text-xs font-medium text-slate-400">Log status</p>
              <p className={"mt-2 text-lg font-semibold transition-colors duration-200 " + (valid === false ? "text-rose-300" : valid === true ? "text-emerald-300" : "text-slate-200")}>
                {valid === null ? "Unavailable" : valid ? "Verified" : "Tampered"}
              </p>
              <p className="mt-1 text-xs text-slate-400">Integrity verification</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 shadow-sm">
              <p className="text-xs font-medium text-slate-400">Active alerts</p>
              <p className={"mt-2 text-lg font-semibold transition-colors duration-200 " + (valid === null ? "text-slate-300" : alerts.length ? "text-rose-300" : "text-emerald-300")}>
                {valid === null ? "—" : alerts.length}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {valid === null ? "Waiting for backend" : alerts.length ? "Requires review" : "No policy issues detected"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 shadow-sm">
              <p className="text-xs font-medium text-slate-400">Anchors</p>
              <p className="mt-2 text-lg font-semibold text-slate-100">{valid === null ? "—" : anchors.length}</p>
              <p className="mt-1 text-xs text-slate-400">{valid === null ? "Waiting for backend" : "Log fingerprints recorded"}</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 shadow-sm">
              <p className="text-xs font-medium text-slate-400">Latest ledger entry</p>
              {ledger.length ? (
                <>
                  <p className="mt-2 truncate text-sm font-semibold text-slate-100">
                    #{ledger[0][0]} · {JSON.parse(ledger[0][1]).event || "Ledger event"}
                  </p>
                  <p className="mt-1 truncate font-mono text-xs tabular-nums text-slate-400">
                    {JSON.parse(ledger[0][1]).agent || "Unknown agent"} · {JSON.parse(ledger[0][1]).amount != null ? `$${JSON.parse(ledger[0][1]).amount}` : "Amount not recorded"}
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-2 text-sm font-semibold text-slate-200">{valid === null ? "Unavailable" : "No entries yet"}</p>
                  <p className="mt-1 text-xs text-slate-400">{valid === null ? "Waiting for backend" : "Activity will appear here."}</p>
                </>
              )}
            </div>
          </div>
        </header>

        <section className="space-y-5 rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold">Anchoring</h2>
              <p className="mt-1 text-sm text-slate-400">
                Record the latest log fingerprint separately so later changes can be detected.
              </p>
            </div>
            <span className="w-fit rounded-full border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300">
              {valid === null ? "— anchors" : `${anchors.length} ${anchors.length === 1 ? "anchor" : "anchors"}`}
            </span>
          </div>
          <p className="max-w-4xl text-sm leading-6 text-slate-400">
            Anchoring saves the log&apos;s latest fingerprint outside the log itself. If someone later rewrites
            history, even re-chaining every entry, the anchored fingerprint no longer matches. A local
            anchor sits in the same database, so it is only a stand-in. Only a blockchain anchor protects
            against someone with full access.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={doAnchor}
              disabled={anchorBusy}
              className="rounded-lg bg-teal-500 px-4 py-2.5 text-sm font-medium text-slate-950 transition-colors duration-200 hover:bg-teal-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {anchorBusy ? "Anchoring..." : "Anchor now"}
            </button>
            <button
              onClick={doCheck}
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors duration-200 hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Check anchors
            </button>
          </div>
          {anchorMsg && (
            <p className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-300 transition-colors duration-200">
              {anchorMsg}
            </p>
          )}

          {check && (
            <div
              className={
                "rounded-lg border p-4 transition-colors duration-200 " +
                (check.count === 0
                  ? "border-slate-700 bg-slate-950"
                  : check.ok
                  ? "border-emerald-500/30 bg-emerald-500/10"
                  : "border-rose-500/30 bg-rose-500/10")
              }
            >
              <div className="font-semibold">
                {check.count === 0
                  ? "No anchors yet."
                  : check.ok
                  ? "All anchors match the log."
                  : "MISMATCH: the log was changed after it was anchored."}
              </div>
              <div className="mt-2 space-y-1 text-sm text-slate-300">
                {check.results.map((r) => (
                  <div key={r.id}>
                    Anchor #{r.id} (log entry #{r.ledger_id}): <span className="font-mono">{r.status}</span>
                    {" · "}compared with {r.compared_with}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            {anchors.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-700 bg-slate-950/60 px-4 py-5 text-center">
                <p className="text-sm font-medium text-slate-300">No anchors recorded</p>
                <p className="mt-1 text-xs text-slate-400">
                  {valid === null
                    ? "Connect to the backend to load anchors."
                    : "Use “Anchor now” to save a fingerprint. Local anchors are not on the blockchain."}
                </p>
              </div>
            ) : (
              anchors.slice(0, 5).map((a) => (
                <div key={a.id} className="flex flex-col justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950 p-4 text-sm transition-colors duration-200 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <span className="font-semibold">Anchor #{a.id}</span>
                    <span className="text-slate-400"> · log entry #{a.ledger_id}</span>
                    <div className="mt-1 max-w-md truncate font-mono text-xs text-slate-400">{a.hash}</div>
                  </div>
                  <div className="sm:text-right">
                    {a.mode === "chain" ? (
                      <span className="font-medium text-emerald-400">
                        On the blockchain{" "}
                        {a.explorer_url && (
                          <a href={a.explorer_url} target="_blank" rel="noreferrer" className="underline decoration-emerald-500/50 underline-offset-2 transition-colors duration-200 hover:text-emerald-300 focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400">
                            view
                          </a>
                        )}
                      </span>
                    ) : (
                      <span className="font-medium text-amber-300">
                        Saved locally (not on the blockchain)
                        {a.note && <span className="mt-1 block text-xs font-normal text-slate-400">{a.note}</span>}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">Alerts</h2>
              <p className="mt-1 text-sm text-slate-400">Policy events that may need your attention.</p>
            </div>
            <span className={"rounded-full px-2.5 py-1 text-xs font-medium transition-colors duration-200 " + (valid === null ? "bg-slate-800 text-slate-300" : alerts.length ? "bg-rose-500/10 text-rose-300" : "bg-emerald-500/10 text-emerald-300")}>
              {valid === null ? "— alerts" : `${alerts.length} ${alerts.length === 1 ? "alert" : "alerts"}`}
            </span>
          </div>
          <div className="space-y-2">
            {alerts.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/60 px-5 py-8 text-center">
                <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                    <path d="m5 12 4.5 4.5L19 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <p className="mt-3 text-sm font-medium text-slate-200">{valid === null ? "Alerts unavailable" : "All clear"}</p>
                <p className="mt-1 text-sm text-slate-400">
                  {valid === null ? "Connect to the backend to load policy alerts." : "No policy alerts have been detected."}
                </p>
              </div>
            )}
            {alerts.map((a, i) => (
              <div key={i} className="flex gap-3 rounded-xl border border-rose-500/20 bg-rose-500/[0.06] p-4 transition-colors duration-200">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-300">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    {a.type === "bad_credentials" ? (
                      <>
                        <circle cx="12" cy="8" r="3" />
                        <path d="M6 20v-1a6 6 0 0 1 12 0v1M18 8h3m-1.5-1.5v3" />
                      </>
                    ) : a.type === "unlisted_merchant" ? (
                      <>
                        <path d="M3 10h18l-2-6H5l-2 6Z" />
                        <path d="M5 10v10h14V10M9 20v-6h6v6M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
                      </>
                    ) : a.type === "over_budget" ? (
                      <>
                        <rect x="3" y="6" width="18" height="14" rx="2" />
                        <path d="M3 10h18m-7 5h3M7 6V4h11" />
                      </>
                    ) : a.type === "high_frequency" ? (
                      <>
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 7v5l3 2" />
                      </>
                    ) : a.type === "invalid_amount" ? (
                      <>
                        <path d="M12 3v18m4-14c-.8-1-2-1.5-4-1.5-2.2 0-4 1.2-4 3s1.3 2.6 4 3 4 1.1 4 3-1.8 3-4 3c-1.8 0-3.3-.6-4-1.7M4 4l16 16" />
                      </>
                    ) : a.type === "unauthorized_approval" ? (
                      <>
                        <path d="M12 3 20 6v5c0 5-3.4 8.3-8 10-4.6-1.7-8-5-8-10V6l8-3Z" />
                        <path d="M12 8v4m0 3h.01" />
                      </>
                    ) : (
                      <>
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 8v4m0 4h.01" />
                      </>
                    )}
                  </svg>
                </span>
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-rose-300">{a.type.replaceAll("_", " ")}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-300">
                    <span className="font-medium text-slate-100">{a.agent}</span>
                    <span className="text-slate-400"> · </span>
                    {a.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Ledger</h2>
            <p className="mt-1 text-sm text-slate-400">A tamper-evident timeline of agent commerce events.</p>
          </div>
          <div className="space-y-3">
            {ledger.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/60 px-5 py-8 text-center">
                <p className="text-sm font-medium text-slate-200">{valid === null ? "Ledger unavailable" : "Your ledger is ready"}</p>
                <p className="mt-1 text-sm text-slate-400">
                  {valid === null ? "Connect to the backend to load ledger entries." : "Agent activity will appear here as events are recorded."}
                </p>
              </div>
            )}
            {ledger.map((row) => {
              const e: LedgerEvent = JSON.parse(row[1]);
              const decision = e.decision || e.result;
              const color =
                decision === "approved" || decision === "deal"
                  ? "border-l-emerald-500"
                  : decision === "blocked" || decision === "no_deal"
                  ? "border-l-rose-500"
                  : decision === "needs_approval"
                  ? "border-l-amber-400"
                  : "border-l-slate-600";

              return (
                <article key={row[0]} className={"rounded-xl border border-slate-800 border-l-4 bg-slate-900 p-4 shadow-sm transition-colors duration-200 sm:p-5 " + color}>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="font-mono text-xs tabular-nums text-slate-400">ENTRY #{row[0]}</p>
                      <p className="mt-1 font-medium text-slate-100">
                        <span className="capitalize">{e.event || decision || "Ledger event"}</span>
                        <span className="text-slate-400"> · </span>
                        <span>{e.agent || "Unknown agent"}</span>
                        <span className="text-slate-400"> · </span>
                        <span className="font-mono text-sm tabular-nums">{e.amount != null ? `$${e.amount}` : "Amount not recorded"}</span>
                      </p>
                    </div>
                    <span
                      className={
                        "w-fit rounded-full px-2.5 py-1 text-xs font-medium transition-colors duration-200 " +
                        (decision === "approved" || decision === "deal"
                          ? "bg-emerald-500/10 text-emerald-300"
                          : decision === "blocked" || decision === "no_deal"
                          ? "bg-rose-500/10 text-rose-300"
                          : decision === "needs_approval"
                          ? "bg-amber-500/10 text-amber-300"
                          : "bg-slate-800 text-slate-300")
                      }
                    >
                      {decision || "recorded"}
                    </span>
                  </div>
                  <details className="mt-4 border-t border-slate-800 pt-3">
                    <summary className="w-fit cursor-pointer text-xs font-medium text-slate-400 marker:text-slate-400 transition-colors duration-200 hover:text-slate-200 focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400">
                      Show details
                    </summary>
                    <pre className="mt-3 overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-400">
                      {JSON.stringify(e, null, 2)}
                    </pre>
                  </details>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}