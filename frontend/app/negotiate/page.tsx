"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Nav from "../Nav";

const API = "http://127.0.0.1:8000";

export default function Negotiate() {
  const [setup, setSetup] = useState<any>(null);
  const [maxPrice, setMaxPrice] = useState(300);
  const [result, setResult] = useState<any>(null);
  const [shown, setShown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const s = localStorage.getItem("pact_setup");
      if (s) setSetup(JSON.parse(s));
    } catch (e) {}
  }, []);

  async function doSetup() {
    setError("");
    try {
      const r = await (await fetch(API + "/demo/setup", { method: "POST" })).json();
      setSetup(r);
      setResult(null);
      setShown(0);
      try {
        localStorage.setItem("pact_setup", JSON.stringify(r));
      } catch (e) {}
    } catch (e) {
      setError("Cannot reach the backend. Is it running?");
    }
  }

  async function negotiate() {
    if (!setup) return;
    setBusy(true);
    setResult(null);
    setShown(0);
    setError("");
    try {
      const r = await (
        await fetch(API + "/negotiate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            agent_id: setup.agent_id,
            api_key: setup.api_key,
            service_id: setup.service_id,
            max_price: maxPrice,
          }),
        })
      ).json();
      setResult(r);
      const n = (r.rounds || []).length;
      if (n === 0) {
        setBusy(false);
        return;
      }
      let i = 0;
      const t = setInterval(() => {
        i++;
        setShown(i);
        if (i >= n) {
          clearInterval(t);
          setBusy(false);
        }
      }, 700);
    } catch (e) {
      setError("Cannot reach the backend. Is it running?");
      setBusy(false);
    }
  }

  const rounds: any[] = result?.rounds || [];
  const finished = result && shown >= rounds.length;
  const pay = result?.payment;

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-8">
      <div className="max-w-3xl mx-auto space-y-8">
        <Nav />
        <h1 className="text-3xl font-bold">Negotiate</h1>

        <section className="bg-slate-900 rounded-lg p-5 space-y-3">
          <h2 className="text-xl font-semibold">Step 1: Set up the demo</h2>
          <p className="text-slate-400 text-sm">
            Creates a ₹500 box, an agent with its own secret key, and a seller listing an
            airport cab at ₹400. Pressing this again resets the box.
          </p>
          <button onClick={doSetup} className="bg-blue-600 hover:bg-blue-500 px-4 py-2 rounded font-semibold">
            Set up demo data
          </button>
          {setup && (
            <div className="text-sm text-slate-300">
              Ready: agent <span className="font-mono">{setup.agent_id}</span> · box{" "}
              <span className="font-mono">{setup.box_id}</span> (₹{setup.budget}) · service{" "}
              <span className="font-mono">{setup.service_name}</span> listed at ₹{setup.list_price}
            </div>
          )}
        </section>

        <section className="bg-slate-900 rounded-lg p-5 space-y-4">
          <h2 className="text-xl font-semibold">Step 2: The agent negotiates</h2>
          <div className="flex items-center gap-4">
            <label className="text-slate-300">Most the agent may pay: ₹</label>
            <input
              type="number"
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="bg-slate-800 border border-slate-700 rounded px-3 py-2 w-28"
            />
            <button
              onClick={negotiate}
              disabled={!setup || busy}
              className="bg-green-600 hover:bg-green-500 disabled:opacity-40 px-4 py-2 rounded font-semibold"
            >
              Start negotiation
            </button>
          </div>
          {!setup && <p className="text-yellow-500 text-sm">Do step 1 first.</p>}
          {error && <p className="text-red-400 text-sm">{error}</p>}
        </section>

        {result && (
          <section className="space-y-3">
            <h2 className="text-xl font-semibold">Rounds</h2>
            {rounds.slice(0, shown).map((r) => (
              <div key={r.round} className="bg-slate-900 rounded-lg p-4 flex items-center justify-between">
                <span className="font-semibold">Round {r.round}</span>
                <span className="text-red-300">Seller asks ₹{r.seller_offer}</span>
                <span className="text-green-300">Buyer offers ₹{r.buyer_offer}</span>
              </div>
            ))}

            {rounds.length === 0 && result.result === "no_deal" && (
              <div className="bg-red-950 border border-red-800 rounded-lg p-4">
                No deal: the agent's maximum is below the seller's minimum, so the negotiation ended
                before it started.
              </div>
            )}

            {result.result === "blocked" && (
              <div className="bg-red-950 border border-red-800 rounded-lg p-4">
                Blocked: {result.reason}. If you reset the database, press "Set up demo data" again.
              </div>
            )}

            {finished && result.result === "deal" && (
              <div className="bg-slate-900 border-2 border-green-700 rounded-lg p-5 space-y-2">
                <div className="text-2xl font-bold text-green-400">Deal at ₹{result.price}</div>
                <div>
                  Payment check:{" "}
                  <span
                    className={
                      "font-mono " +
                      (pay?.decision === "approved"
                        ? "text-green-400"
                        : pay?.decision === "needs_approval"
                        ? "text-yellow-400"
                        : "text-red-400")
                    }
                  >
                    {pay?.decision}
                  </span>{" "}
                  ({pay?.reason})
                </div>
                {pay?.decision === "needs_approval" && (
                  <Link href="/approvals" className="inline-block text-blue-400 underline">
                    Go to Approvals to decide
                  </Link>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}