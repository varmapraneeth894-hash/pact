"use client";
import { useEffect, useState } from "react";
import Nav from "../Nav";

const API = "http://127.0.0.1:8000";

export default function Approvals() {
  const [items, setItems] = useState<any[]>([]);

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
    <main className="min-h-screen bg-slate-950 text-slate-100 p-8">
      <div className="max-w-5xl mx-auto space-y-8">
        <Nav />
        <h1 className="text-3xl font-bold">Approvals</h1>

        <section>
          <h2 className="text-xl font-semibold mb-3">Waiting for a human ({pending.length})</h2>
          <div className="space-y-3">
            {pending.length === 0 && <p className="text-slate-400">Nothing waiting.</p>}
            {pending.map((i) => (
              <div key={i.id} className="bg-slate-900 border border-yellow-700 rounded-lg p-4 flex items-center justify-between">
                <div>
                  <div className="font-semibold">
                    {i.agent} wants to pay {i.merchant}: ₹{i.amount}
                  </div>
                  <div className="text-sm text-slate-400">box: {i.box} · request #{i.id}</div>
                </div>
                <div className="flex gap-3">
                  <button onClick={() => decide(i.id, true)} className="bg-green-600 hover:bg-green-500 px-4 py-2 rounded font-semibold">Approve</button>
                  <button onClick={() => decide(i.id, false)} className="bg-red-600 hover:bg-red-500 px-4 py-2 rounded font-semibold">Reject</button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">Decided</h2>
          <div className="space-y-2">
            {done.map((i) => (
              <div key={i.id} className="bg-slate-900 rounded p-3 flex justify-between">
                <span>#{i.id} · {i.agent} → {i.merchant} · ₹{i.amount}</span>
                <span className={i.status === "approved" ? "text-green-400 font-mono" : "text-red-400 font-mono"}>{i.status}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}