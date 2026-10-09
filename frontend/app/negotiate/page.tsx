"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Nav from "../Nav";

const API = "http://127.0.0.1:8000";

export default function Negotiate() {
  const [setup, setSetup] = useState<any>(null);
  const [services, setServices] = useState<any[]>([]);
  const [serviceId, setServiceId] = useState("");
  const [maxPrice, setMaxPrice] = useState(300);
  const [result, setResult] = useState<any>(null);
  const [shown, setShown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function loadServices() {
    try {
      const s = await (await fetch(API + "/services")).json();
      setServices(s);
      setServiceId((cur) => cur || (s.length ? s[0].id : ""));
    } catch (e) {}
  }

  useEffect(() => {
    try {
      const s = localStorage.getItem("pact_setup");
      if (s) setSetup(JSON.parse(s));
    } catch (e) {}
    loadServices();
  }, []);

  async function doSetup() {
    setError("");
    try {
      const r = await (await fetch(API + "/demo/setup", { method: "POST" })).json();
      setSetup(r);
      setResult(null);
      setShown(0);
      setServiceId(r.service_id);
      try {
        localStorage.setItem("pact_setup", JSON.stringify(r));
      } catch (e) {}
      loadServices();
    } catch (e) {
      setError("Cannot reach the backend. Is it running?");
    }
  }

  async function negotiate() {
    if (!setup || !serviceId) return;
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
            service_id: serviceId,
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
      }, 900);
    } catch (e) {
      setError("Cannot reach the backend. Is it running?");
      setBusy(false);
    }
  }

  const rounds: any[] = result?.rounds || [];
  const finished = result && shown >= rounds.length;
  const pay = result?.payment;
  const dealt = !!finished && result?.result === "deal";

  // ---------- balance scale ----------
  const cur = shown > 0 ? rounds[shown - 1] : null;
  const sellerVal = dealt ? result.price : cur?.seller_offer;
  const buyerVal = dealt ? result.price : cur?.buyer_offer;
  const maxGap = rounds.length
    ? Math.max(Math.abs(rounds[0].seller_offer - rounds[0].buyer_offer), 1)
    : 1;
  let angle = 0;
  if (cur && !dealt) {
    angle = Math.max(-18, Math.min(18, -((cur.seller_offer - cur.buyer_offer) / maxGap) * 18));
  }
  const rad = (angle * Math.PI) / 180;
  const L = 180;
  const lx = 300 - L * Math.cos(rad);
  const ly = 60 - L * Math.sin(rad);
  const rx = 300 + L * Math.cos(rad);
  const ry = 60 + L * Math.sin(rad);
  const beamColor = dealt ? "#4ade80" : "#94a3b8";

  // ---------- line graph ----------
  const W = 600, H = 260, padL = 54, padR = 24, padT = 24, padB = 38;
  const vals: number[] = [];
  rounds.forEach((r) => vals.push(r.seller_offer, r.buyer_offer));
  if (result?.price) vals.push(result.price);
  const lo = vals.length ? Math.min(...vals) : 0;
  const hi = vals.length ? Math.max(...vals) : 1;
  const span = hi - lo || 1;
  const yMin = lo - span * 0.1;
  const yMax = hi + span * 0.1;
  const gx = (i: number) => padL + (i / 4) * (W - padL - padR);
  const gy = (v: number) => padT + (1 - (v - yMin) / (yMax - yMin)) * (H - padT - padB);
  const sellerPts = rounds.slice(0, shown).map((r, i) => gx(i) + "," + gy(r.seller_offer)).join(" ");
  const buyerPts = rounds.slice(0, shown).map((r, i) => gx(i) + "," + gy(r.buyer_offer)).join(" ");
  const ticks = [0, 1, 2, 3].map((k) => yMin + ((yMax - yMin) * k) / 3);
  const lastIdx = Math.max(shown - 1, 0);

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-8">
      <div className="max-w-3xl mx-auto space-y-8">
        <Nav />
        <h1 className="text-3xl font-bold">Negotiate</h1>

        <section className="bg-slate-900 rounded-lg p-5 space-y-3">
          <h2 className="text-xl font-semibold">Step 1: Set up the demo</h2>
          <p className="text-slate-400 text-sm">
            Creates a ₹500 box (auto-approves up to ₹280) and an agent with its own secret key, and
            resets the demo cab listing. Pressing this again resets the box.
          </p>
          <button onClick={doSetup} className="bg-blue-600 hover:bg-blue-500 px-4 py-2 rounded font-semibold">
            Set up demo data
          </button>
          {setup && (
            <div className="text-sm text-slate-300">
              Ready: agent <span className="font-mono">{setup.agent_id}</span> · box{" "}
              <span className="font-mono">{setup.box_id}</span> (₹{setup.budget})
            </div>
          )}
        </section>

        <section className="bg-slate-900 rounded-lg p-5 space-y-4">
          <h2 className="text-xl font-semibold">Step 2: The agent negotiates</h2>
          <label className="block">
            <span className="text-slate-300">Service to buy</span>
            <select value={serviceId} onChange={(e) => setServiceId(e.target.value)}
              className="mt-1 w-full bg-slate-800 border border-slate-700 rounded px-3 py-2">
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} · listed ₹{s.list_price} · {s.strategy} seller
                </option>
              ))}
            </select>
          </label>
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
              disabled={!setup || busy || !serviceId}
              className="bg-green-600 hover:bg-green-500 disabled:opacity-40 px-4 py-2 rounded font-semibold"
            >
              Start negotiation
            </button>
          </div>
          {!setup && <p className="text-yellow-500 text-sm">Do step 1 first.</p>}
          {error && <p className="text-red-400 text-sm">{error}</p>}
        </section>

        {result && rounds.length > 0 && (
          <section className="bg-slate-900 rounded-lg p-5 space-y-2">
            <h2 className="text-xl font-semibold">Live balance</h2>
            <svg viewBox="0 0 600 230" className="w-full">
              {/* stand */}
              <line x1="300" y1="60" x2="300" y2="205" stroke="#475569" strokeWidth="6" />
              <rect x="240" y="205" width="120" height="10" rx="5" fill="#475569" />
              <circle cx="300" cy="60" r="9" fill={beamColor} />

              {/* beam */}
              <g style={{ transform: "rotate(" + angle + "deg)", transformOrigin: "300px 60px", transition: "transform 0.7s ease-in-out" }}>
                <line x1={300 - L} y1="60" x2={300 + L} y2="60" stroke={beamColor} strokeWidth="7" strokeLinecap="round" />
              </g>

              {/* seller pan (left) */}
              <g style={{ transform: "translate(" + lx + "px," + ly + "px)", transition: "transform 0.7s ease-in-out" }}>
                <line x1="0" y1="0" x2="-48" y2="62" stroke="#94a3b8" strokeWidth="2" />
                <line x1="0" y1="0" x2="48" y2="62" stroke="#94a3b8" strokeWidth="2" />
                <rect x="-58" y="62" width="116" height="12" rx="6" fill="#f87171" />
                <text x="0" y="98" textAnchor="middle" fill="#fca5a5" fontSize="15" fontWeight="600">
                  {sellerVal !== undefined ? "Seller ₹" + sellerVal : "Seller"}
                </text>
              </g>

              {/* buyer pan (right) */}
              <g style={{ transform: "translate(" + rx + "px," + ry + "px)", transition: "transform 0.7s ease-in-out" }}>
                <line x1="0" y1="0" x2="-48" y2="62" stroke="#94a3b8" strokeWidth="2" />
                <line x1="0" y1="0" x2="48" y2="62" stroke="#94a3b8" strokeWidth="2" />
                <rect x="-58" y="62" width="116" height="12" rx="6" fill="#4ade80" />
                <text x="0" y="98" textAnchor="middle" fill="#86efac" fontSize="15" fontWeight="600">
                  {buyerVal !== undefined ? "Buyer ₹" + buyerVal : "Buyer"}
                </text>
              </g>
            </svg>
            <p className="text-center text-sm text-slate-400">
              {dealt
                ? "Balanced: both sides agreed at ₹" + result.price
                : finished
                ? "The scale never balanced"
                : "The beam tilts toward the higher number and levels out as the gap closes"}
            </p>
          </section>
        )}

        {result && rounds.length > 0 && (
          <section className="bg-slate-900 rounded-lg p-5 space-y-2">
            <h2 className="text-xl font-semibold">Price graph</h2>
            <svg viewBox={"0 0 " + W + " " + H} className="w-full">
              {ticks.map((t, k) => (
                <g key={k}>
                  <line x1={padL} y1={gy(t)} x2={W - padR} y2={gy(t)} stroke="#1e293b" strokeWidth="1" />
                  <text x={padL - 8} y={gy(t) + 4} textAnchor="end" fill="#64748b" fontSize="11">
                    ₹{Math.round(t)}
                  </text>
                </g>
              ))}
              {[0, 1, 2, 3, 4].map((i) => (
                <text key={i} x={gx(i)} y={H - 14} textAnchor="middle" fill="#64748b" fontSize="11">
                  Round {i + 1}
                </text>
              ))}

              {shown > 0 && <polyline points={sellerPts} fill="none" stroke="#f87171" strokeWidth="3" />}
              {shown > 0 && <polyline points={buyerPts} fill="none" stroke="#4ade80" strokeWidth="3" />}

              {rounds.slice(0, shown).map((r, i) => (
                <g key={i}>
                  <circle cx={gx(i)} cy={gy(r.seller_offer)} r="5" fill="#f87171" />
                  <circle cx={gx(i)} cy={gy(r.buyer_offer)} r="5" fill="#4ade80" />
                </g>
              ))}

              {dealt && (
                <g>
                  <line x1={padL} y1={gy(result.price)} x2={W - padR} y2={gy(result.price)}
                    stroke="#facc15" strokeWidth="2" strokeDasharray="6 5" />
                  <circle cx={gx(lastIdx)} cy={gy(result.price)} r="8" fill="#facc15" />
                  <text x={W - padR} y={gy(result.price) - 8} textAnchor="end" fill="#facc15" fontSize="13" fontWeight="700">
                    Deal ₹{result.price}
                  </text>
                </g>
              )}
            </svg>
            <div className="flex gap-6 text-sm justify-center">
              <span className="text-red-300">● Seller asks</span>
              <span className="text-green-300">● Buyer offers</span>
              <span className="text-yellow-300">- - Final price</span>
            </div>
          </section>
        )}

        {result && (
          <section className="space-y-3">
            <h2 className="text-xl font-semibold">
              Rounds{result.strategy ? " (" + result.strategy + " seller)" : ""}
            </h2>
            {rounds.slice(0, shown).map((r) => (
              <div key={r.round} className="bg-slate-900 rounded-lg p-4 flex items-center justify-between">
                <span className="font-semibold">Round {r.round}</span>
                <span className="text-red-300">Seller asks ₹{r.seller_offer}</span>
                <span className="text-green-300">Buyer offers ₹{r.buyer_offer}</span>
              </div>
            ))}

            {finished && result.result === "no_deal" && (
              <div className="bg-red-950 border border-red-800 rounded-lg p-4">
                No deal: {result.reason}.
              </div>
            )}

            {result.result === "blocked" && (
              <div className="bg-red-950 border border-red-800 rounded-lg p-4">
                Blocked: {result.reason}. If you reset the database, press "Set up demo data" again.
              </div>
            )}

            {result.result === "failed" && (
              <div className="bg-red-950 border border-red-800 rounded-lg p-4">{result.reason}</div>
            )}

            {dealt && (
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