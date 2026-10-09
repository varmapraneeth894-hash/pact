"use client";
import { useEffect, useState } from "react";
import Nav from "./Nav";

const API = "http://127.0.0.1:8000";

export default function Home() {
  const [valid, setValid] = useState<boolean | null>(null);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [ledger, setLedger] = useState<any[]>([]);
  const [anchors, setAnchors] = useState<any[]>([]);
  const [anchorBusy, setAnchorBusy] = useState(false);
  const [anchorMsg, setAnchorMsg] = useState("");
  const [check, setCheck] = useState<any>(null);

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
    <main className="min-h-screen bg-slate-950 text-slate-100 p-8">
      <div className="max-w-5xl mx-auto space-y-8">
        <Nav />
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold">PACT: Agent Commerce Control</h1>
          <span
            className={
              "px-4 py-2 rounded-full font-semibold " +
              (valid === null
                ? "bg-slate-700"
                : valid
                ? "bg-green-600"
                : "bg-red-600")
            }
          >
            {valid === null ? "Backend offline" : valid ? "Log intact" : "LOG TAMPERED"}
          </span>
        </div>

        <section className="bg-slate-900 rounded-lg p-5 space-y-4">
          <h2 className="text-xl font-semibold">Anchoring</h2>
          <p className="text-slate-400 text-sm">
            Anchoring saves the log's latest fingerprint outside the log itself. If someone later rewrites
            history, even re-chaining every entry, the anchored fingerprint no longer matches. A local
            anchor sits in the same database, so it is only a stand-in. Only a blockchain anchor protects
            against someone with full access.
          </p>
          <div className="flex gap-3">
            <button onClick={doAnchor} disabled={anchorBusy}
              className="bg-blue-600 hover:bg-blue-500 disabled:opacity-40 px-4 py-2 rounded font-semibold">
              {anchorBusy ? "Anchoring..." : "Anchor now"}
            </button>
            <button onClick={doCheck}
              className="bg-slate-700 hover:bg-slate-600 px-4 py-2 rounded font-semibold">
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
                  ? "bg-green-950 border-green-700"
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
                {check.results.map((r: any) => (
                  <div key={r.id}>
                    Anchor #{r.id} (log entry #{r.ledger_id}): <span className="font-mono">{r.status}</span>
                    {" · "}compared with {r.compared_with}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            {anchors.slice(0, 5).map((a) => (
              <div key={a.id} className="bg-slate-950 rounded p-3 flex items-center justify-between gap-4 text-sm">
                <div>
                  <span className="font-semibold">Anchor #{a.id}</span>
                  <span className="text-slate-400"> · log entry #{a.ledger_id}</span>
                  <div className="text-xs text-slate-600 font-mono truncate max-w-md">{a.hash}</div>
                </div>
                <div className="text-right">
                  {a.mode === "chain" ? (
                    <span className="text-green-400 font-semibold">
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
          <h2 className="text-xl font-semibold mb-3">Alerts ({alerts.length})</h2>
          <div className="space-y-2">
            {alerts.length === 0 && <p className="text-slate-400">No alerts.</p>}
            {alerts.map((a, i) => (
              <div key={i} className="bg-red-950 border border-red-800 rounded-lg p-3">
                <span className="font-mono text-red-300">{a.type}</span>
                <span className="text-slate-300"> · {a.agent} · {a.detail}</span>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">Ledger</h2>
          <div className="space-y-2">
            {ledger.map((row) => {
              const e = JSON.parse(row[1]);
              const decision = e.decision || e.result;
              const color =
                decision === "approved" || decision === "deal"
                  ? "border-green-700"
                  : decision === "blocked" || decision === "no_deal"
                  ? "border-red-700"
                  : decision === "needs_approval"
                  ? "border-yellow-600"
                  : "border-slate-700";

              return (
                <div key={row[0]} className={"bg-slate-900 border rounded-lg p-3 " + color}>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="font-mono text-xs text-slate-400">#{row[0]}</div>
                      <div className="font-semibold capitalize">{decision}</div>
                    </div>
                    <div className="text-right text-xs text-slate-400">
                      <div>{e.agent || "agent"}</div>
                      <div>{e.partner || "partner"}</div>
                    </div>
                  </div>
                  <div className="mt-2 text-sm text-slate-300 whitespace-pre-wrap">
                    {JSON.stringify(e, null, 2)}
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