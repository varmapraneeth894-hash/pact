"use client";
import { useEffect, useState } from "react";
import Nav from "./Nav";

const API = "http://127.0.0.1:8000";

export default function Home() {
  const [valid, setValid] = useState<boolean | null>(null);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [ledger, setLedger] = useState<any[]>([]);

  async function load() {
    try {
      const v = await (await fetch(API + "/verify")).json();
      const a = await (await fetch(API + "/alerts")).json();
      const l = await (await fetch(API + "/ledger")).json();
      setValid(v.valid);
      setAlerts(a.alerts);
      setLedger(l.reverse());
    } catch (e) {
      setValid(null);
    }
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, []);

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
                <div key={row[0]} className={"bg-slate-900 border-l-4 rounded p-3 " + color}>
                  <div className="flex justify-between">
                    <span className="font-semibold">#{row[0]} {e.event}</span>
                    {decision && <span className="font-mono">{decision}</span>}
                  </div>
                  <div className="text-sm text-slate-400">
                    {e.agent && <>agent: {e.agent} </>}
                    {e.merchant && <>· shop: {e.merchant} </>}
                    {e.amount !== undefined && <>· amount: {e.amount} </>}
                    {e.reason && <>· {e.reason}</>}
                  </div>
                  <div className="text-xs text-slate-600 font-mono truncate">hash {row[2]}</div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}