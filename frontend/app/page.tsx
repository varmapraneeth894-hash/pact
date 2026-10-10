"use client";
import { useEffect, useState } from "react";
import Nav from "./Nav";

const API = "http://127.0.0.1:8000";

function same(a: any, b: any) {
  return JSON.stringify(a) === JSON.stringify(b);
}

async function safeGet(path: string) {
  try {
    const r = await fetch(API + path);
    return await r.json();
  } catch (e) {
    return null;
  }
}

function parseRow(row: any) {
  try {
    return JSON.parse(row[1]) || {};
  } catch (e) {
    return {};
  }
}

export default function Home() {
  const [valid, setValid] = useState<boolean | null>(null);
  const [brokenAt, setBrokenAt] = useState<number | null>(null);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [ledger, setLedger] = useState<any[]>([]);
  const [anchors, setAnchors] = useState<any[]>([]);
  const [wallet, setWallet] = useState<any>(null);
  const [anchorBusy, setAnchorBusy] = useState(false);
  const [anchorMsg, setAnchorMsg] = useState("");
  const [check, setCheck] = useState<any>(null);

  async function load() {
    const v = await safeGet("/verify");
    const a = await safeGet("/alerts");
    const l = await safeGet("/ledger");
    const an = await safeGet("/anchors");
    const w = await safeGet("/wallet");

    setValid(typeof v?.valid === "boolean" ? v.valid : null);
    setBrokenAt(v?.broken_at ?? null);

    const nextAlerts = Array.isArray(a?.alerts) ? a.alerts : [];
    setAlerts((p) => (same(p, nextAlerts) ? p : nextAlerts));

    const nextLedger = Array.isArray(l) ? [...l].reverse() : [];
    setLedger((p) => (same(p, nextLedger) ? p : nextLedger));

    const nextAnchors = Array.isArray(an) ? an : [];
    setAnchors((p) => (same(p, nextAnchors) ? p : nextAnchors));

    const nextWallet = w && w.ok ? w : null;
    setWallet((p: any) => (same(p, nextWallet) ? p : nextWallet));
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
    const r = await safeGet("/anchors/check");
    if (r && Array.isArray(r.results)) setCheck(r);
    else setAnchorMsg("Cannot reach the backend.");
  }

  const alertCount = (alerts ?? []).length;
  const latest = ledger.length ? ledger[0] : null;
  const latestEvent = latest ? parseRow(latest) : null;

  const badgeColor =
    valid === null
      ? "border-slate-700 bg-slate-900 text-slate-300"
      : valid
      ? "border-emerald-700 bg-emerald-950/60 text-emerald-300"
      : "border-red-700 bg-red-950/60 text-red-300";

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <Nav />

        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-widest text-teal-400">TRUST &amp; CONTROL</p>
            <h1 className="mt-1 text-4xl font-bold">PACT: Agent Commerce Control</h1>
            <p className="mt-2 text-slate-400">
              A clear view of agent activity, policy alerts, and log integrity.
            </p>
          </div>
          <div className={"rounded-xl border px-5 py-3 " + badgeColor}>
            <p className="text-xs font-semibold tracking-widest">LOG INTEGRITY</p>
            <p className="text-lg font-semibold">
              {valid === null
                ? "Backend offline"
                : valid
                ? "Log intact"
                : "LOG TAMPERED" + (brokenAt ? " (entry #" + brokenAt + ")" : "")}
            </p>
          </div>
        </header>

        <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <p className="text-xs font-medium text-slate-400">Log status</p>
            <p className={"mt-2 text-lg font-semibold " + (valid === false ? "text-red-400" : "text-emerald-400")}>
              {valid === null ? "—" : valid ? "Verified" : "Broken"}
            </p>
            <p className="mt-1 text-xs text-slate-400">Integrity verification</p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <p className="text-xs font-medium text-slate-400">Active alerts</p>
            <p className={"mt-2 text-lg font-semibold " + (alertCount > 0 ? "text-red-400" : "text-slate-100")}>
              {valid === null ? "—" : alertCount}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {alertCount > 0 ? "Policy issues detected" : "No policy issues detected"}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <p className="text-xs font-medium text-slate-400">Anchors</p>
            <p className="mt-2 text-lg font-semibold">{(anchors ?? []).length}</p>
            <p className="mt-1 text-xs text-slate-400">Log fingerprints recorded</p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <p className="text-xs font-medium text-slate-400">Main wallet</p>
            <p className="mt-2 text-lg font-semibold">{wallet ? "₹" + wallet.balance : "—"}</p>
            <p className="mt-1 text-xs text-slate-400">
              {wallet ? "₹" + wallet.in_boxes + " in boxes · ₹" + wallet.spent + " spent" : "Wallet not available"}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <p className="text-xs font-medium text-slate-400">Latest ledger entry</p>
            <p className="mt-2 text-sm font-semibold">
              {latest ? "#" + latest[0] + " · " + (latestEvent?.event ?? "event") : "—"}
            </p>
            <p className="mt-1 text-xs font-mono text-slate-400">
              {latestEvent?.agent ? latestEvent.agent : ""}
              {latestEvent?.amount !== undefined ? " · ₹" + latestEvent.amount : ""}
            </p>
          </div>
        </section>

        <section className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Anchoring</h2>
            <span className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-300">
              {(anchors ?? []).length} anchors
            </span>
          </div>
          <p className="text-slate-400 text-sm">
            Anchoring saves the log's latest fingerprint outside the log itself. If someone later rewrites
            history, even re-chaining every entry, the anchored fingerprint no longer matches. A local anchor
            sits in the same database, so it is only a stand-in. Only a blockchain anchor protects against
            someone with full access.
          </p>
          <div className="flex gap-3">
            <button
              onClick={doAnchor}
              disabled={anchorBusy}
              className="bg-teal-500 hover:bg-teal-400 text-slate-950 disabled:opacity-40 px-4 py-2 rounded-lg font-semibold"
            >
              {anchorBusy ? "Anchoring..." : "Anchor now"}
            </button>
            <button
              onClick={doCheck}
              className="bg-slate-800 hover:bg-slate-700 border border-slate-700 px-4 py-2 rounded-lg font-semibold"
            >
              Check anchors
            </button>
          </div>
          {anchorMsg && <p className="text-sm text-slate-300">{anchorMsg}</p>}

          {check && (
            <div
              className={
                "rounded-lg p-3 border " +
                (check.count === 0
                  ? "bg-slate-800 border-slate-600"
                  : check.ok
                  ? "bg-emerald-950 border-emerald-700"
                  : "bg-red-950 border-red-700")
              }
            >
              <div className="font-semibold">
                {check.count === 0
                  ? "No anchors yet."
                  : check.ok
                  ? "All anchors match the log."
                  : "MISMATCH: the log was changed after it was anchored."}
              </div>
              <div className="text-sm text-slate-300 mt-1 space-y-1">
                {(check.results ?? []).map((r: any) => (
                  <div key={r.id}>
                    Anchor #{r.id} (log entry #{r.ledger_id}): <span className="font-mono">{r.status}</span>
                    {" · "}compared with {r.compared_with}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            {(anchors ?? []).slice(0, 5).map((a: any) => (
              <div
                key={a.id}
                className="rounded-lg border border-slate-800 bg-slate-950 p-3 flex items-center justify-between gap-4 text-sm"
              >
                <div className="min-w-0">
                  <span className="font-semibold">Anchor #{a.id}</span>
                  <span className="text-slate-400"> · log entry #{a.ledger_id}</span>
                  <div className="text-xs text-slate-500 font-mono truncate">{a.hash}</div>
                </div>
                <div className="text-right shrink-0">
                  {a.mode === "chain" ? (
                    <span className="text-emerald-400 font-semibold">
                      On the blockchain{" "}
                      {a.explorer_url && (
                        <a href={a.explorer_url} target="_blank" rel="noreferrer" className="underline text-blue-400">
                          view
                        </a>
                      )}
                    </span>
                  ) : (
                    <span className="text-yellow-400 font-semibold">
                      Saved locally (not on the blockchain)
                      {a.note && <div className="text-xs text-slate-500 font-normal">{a.note}</div>}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">Alerts ({alertCount})</h2>
          <div className="space-y-2">
            {alertCount === 0 && <p className="text-slate-400">No alerts.</p>}
            {(alerts ?? []).map((a: any, i: number) => (
              <div key={i} className="rounded-lg border border-red-800 bg-red-950/60 p-3">
                <span className="font-mono text-red-300">{a?.type}</span>
                <span className="text-slate-300">
                  {" "}· {a?.agent} · {a?.detail}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">Ledger</h2>
          <div className="space-y-2">
            {ledger.length === 0 && <p className="text-slate-400">The log is empty.</p>}
            {ledger.map((row: any) => {
              const e = parseRow(row);
              const decision = e.decision || e.result;
              const color =
                decision === "approved" || decision === "deal"
                  ? "border-emerald-700"
                  : decision === "blocked" || decision === "no_deal" || decision === "rejected"
                  ? "border-red-700"
                  : decision === "needs_approval"
                  ? "border-yellow-600"
                  : "border-slate-700";
              return (
                <div key={row[0]} className={"rounded-lg border-l-4 bg-slate-900 p-3 " + color}>
                  <div className="flex justify-between gap-3">
                    <span className="font-semibold">
                      {e.event || e.type || "Ledger entry"}
                      {row[0] !== undefined ? " #" + row[0] : ""}
                    </span>
                    <span className="text-xs font-mono text-slate-400">
                      {e.decision || e.result || "pending"}
                    </span>
                  </div>
                  <div className="mt-2 text-sm text-slate-300 space-y-1">
                    {e.agent && <div>Agent: {e.agent}</div>}
                    {e.amount !== undefined && <div>Amount: ₹{e.amount}</div>}
                    {e.detail && <div>{e.detail}</div>}
                    {e.hash && <div className="font-mono text-xs text-slate-500">{e.hash}</div>}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}