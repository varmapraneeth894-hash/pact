"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Nav from "../Nav";

const API = "http://127.0.0.1:8000";
const SHOPS = ["shop_a", "shop_b"];
const TWEEN_DURATION = 800;
const ROUND_REVEAL_INTERVAL = TWEEN_DURATION + 150;

function useTween(target: number, ms = 800) {
  const [value, setValue] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      current.current = target;
      setValue(target);
      return;
    }
    const from = current.current;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      const eased = 1 - Math.pow(1 - t, 3);
      current.current = from + (target - from) * eased;
      setValue(current.current);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return value;
}

function useDampedWobble(active: boolean) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(0);
      return;
    }
    const start = performance.now();
    const duration = 1000;
    let raf = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      setValue(3 * Math.sin(progress * Math.PI * 6) * (1 - progress));
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setValue(0);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);
  return value;
}

function useSoftPulse(active: boolean) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(0);
      return;
    }
    const start = performance.now();
    const duration = 900;
    let raf = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      setValue(Math.sin(progress * Math.PI));
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setValue(0);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);
  return value;
}

interface SetupRecord {
  ok?: boolean;
  reason?: string;
  agent_id: string;
  api_key: string;
  box_id: string;
  service_id: string;
}

interface BoxRecord {
  ok?: boolean;
  remaining: number;
  budget: number;
  approval_above: number;
  merchants: string[];
}

interface ServiceRecord {
  id: string;
  name: string;
  list_price: number;
  strategy: string;
}

interface NegotiationRound {
  round: number;
  seller_offer: number;
  buyer_offer: number;
}

interface PaymentResult {
  decision?: string;
  reason?: string;
}

interface NegotiationResult {
  rounds?: NegotiationRound[];
  price: number;
  result?: string;
  strategy?: string;
  reason?: string;
  payment?: PaymentResult;
}

interface GuardRequest {
  agent_id: string;
  api_key: string;
  merchant: string;
  amount: number;
}

interface GuardResult {
  label: string;
  decision: string;
  reason: string;
}

export default function Negotiate() {
  const [setup, setSetup] = useState<SetupRecord | null>(null);
  const [box, setBox] = useState<BoxRecord | null>(null);
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [serviceId, setServiceId] = useState("");
  const [maxPrice, setMaxPrice] = useState(300);
  const [result, setResult] = useState<NegotiationResult | null>(null);
  const [shown, setShown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [budgetInput, setBudgetInput] = useState(500);
  const [approvalInput, setApprovalInput] = useState(280);
  const [shops, setShops] = useState<Record<string, boolean>>({ shop_a: true, shop_b: false });
  const [guard, setGuard] = useState<GuardResult[]>([]);
  const revealTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  async function loadServices() {
    try {
      const s = await (await fetch(API + "/services")).json();
      setServices(s);
      setServiceId((cur) => cur || (s.length ? s[0].id : ""));
    } catch (e) {}
  }

  async function loadBox(id: string) {
    try {
      const b = await (await fetch(API + "/boxes/" + id)).json();
      if (b.ok) setBox(b);
    } catch (e) {}
  }

  useEffect(() => {
    try {
      const s = localStorage.getItem("pact_setup");
      if (s) {
        const parsed = JSON.parse(s);
        setSetup(parsed);
        loadBox(parsed.box_id);
      }
    } catch (e) {}
    loadServices();
  }, []);

  useEffect(() => {
    return () => {
      if (revealTimer.current !== null) {
        clearInterval(revealTimer.current);
      }
    };
  }, []);

  async function doSetup() {
    setError("");
    const merchants = SHOPS.filter((k) => shops[k]);
    try {
      const r = await (
        await fetch(API + "/demo/setup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            budget: budgetInput,
            approval_above: approvalInput,
            merchants,
          }),
        })
      ).json();
      if (r.ok === false) {
        setError(r.reason);
        return;
      }
      setSetup(r);
      setResult(null);
      setShown(0);
      setGuard([]);
      setServiceId(r.service_id);
      try {
        localStorage.setItem("pact_setup", JSON.stringify(r));
      } catch (e) {}
      loadServices();
      loadBox(r.box_id);
    } catch (e) {
      setError("Cannot reach the backend. Is it running?");
    }
  }

  async function negotiate() {
    if (!setup || !serviceId) return;
    if (revealTimer.current !== null) {
      clearInterval(revealTimer.current);
      revealTimer.current = null;
    }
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
        loadBox(setup.box_id);
        return;
      }
      let i = 0;
      revealTimer.current = setInterval(() => {
        i++;
        setShown(i);
        if (i >= n) {
          if (revealTimer.current !== null) {
            clearInterval(revealTimer.current);
            revealTimer.current = null;
          }
          setBusy(false);
          loadBox(setup.box_id);
        }
      }, ROUND_REVEAL_INTERVAL);
    } catch (e) {
      setError("Cannot reach the backend. Is it running?");
      setBusy(false);
    }
  }

  async function tryGuard(kind: string) {
    if (!setup || !box) return;
    const body: GuardRequest = {
      agent_id: setup.agent_id,
      api_key: setup.api_key,
      merchant: box.merchants[0],
      amount: 50,
    };
    let label = "";
    if (kind === "key") {
      body.api_key = "stolen-key";
      label = "Pay ₹50 with a wrong secret key";
    } else if (kind === "shop") {
      body.merchant = "shop_unknown";
      label = "Pay ₹50 to a shop that is not on the list";
    } else {
      body.amount = Math.round((box.remaining + 100) * 100) / 100;
      label = "Pay ₹" + body.amount + " (more than the box has)";
    }
    try {
      const r = await (
        await fetch(API + "/pay", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
      ).json();
      setGuard((prev) => [{ label, decision: r.decision, reason: r.reason }, ...prev].slice(0, 5));
      loadBox(setup.box_id);
    } catch (e) {
      setError("Cannot reach the backend. Is it running?");
    }
  }

  const rounds: NegotiationRound[] = result?.rounds || [];
  const finished = result && shown >= rounds.length;
  const pay = result?.payment;
  const dealt = !!finished && result?.result === "deal";

  // ---------- box meter ----------
  const pct = box ? Math.max(0, Math.min(100, (box.remaining / box.budget) * 100)) : 0;
  const meterColor = pct < 10 ? "bg-red-500" : pct < 30 ? "bg-yellow-500" : "bg-green-500";
  const limitedByBox = box && maxPrice > box.remaining;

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
  const animatedAngle = useTween(angle, TWEEN_DURATION);
  const sellerAmount = useTween(sellerVal ?? 0, TWEEN_DURATION);
  const buyerAmount = useTween(buyerVal ?? 0, TWEEN_DURATION);
  const wobble = useDampedWobble(dealt);
  const pulse = useSoftPulse(dealt);
  const graphProgress = useTween(Math.max(shown - 1, 0), TWEEN_DURATION);
  const dotProgress = useTween(shown, TWEEN_DURATION);
  const roundListProgress = useTween(shown, 250);
  const dealProgress = useTween(dealt ? 1 : 0, TWEEN_DURATION);
  const rad = ((animatedAngle + wobble) * Math.PI) / 180;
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
  const animatedPoints = (offer: "seller_offer" | "buyer_offer") => {
    if (shown === 0) return "";
    const endIndex = shown - 1;
    const progress = Math.max(0, Math.min(graphProgress, endIndex));
    const lastComplete = Math.floor(progress);
    const points = rounds
      .slice(0, lastComplete + 1)
      .map((round, index) => gx(index) + "," + gy(round[offer]));
    if (lastComplete < endIndex) {
      const startValue = rounds[lastComplete][offer];
      const endValue = rounds[lastComplete + 1][offer];
      const segment = progress - lastComplete;
      const x = gx(lastComplete) + (gx(lastComplete + 1) - gx(lastComplete)) * segment;
      const value = startValue + (endValue - startValue) * segment;
      points.push(x + "," + gy(value));
    }
    return points.join(" ");
  };
  const sellerPts = animatedPoints("seller_offer");
  const buyerPts = animatedPoints("buyer_offer");
  const ticks = [0, 1, 2, 3].map((k) => yMin + ((yMax - yMin) * k) / 3);
  const lastIdx = Math.max(shown - 1, 0);

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <Nav />
        <header className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-400">PACT · Agent commerce</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Negotiate</h1>
          <p className="text-sm text-slate-400">Set clear spending limits, let your agent negotiate, and review the outcome.</p>
        </header>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div className="space-y-6">
            <section className="space-y-5 rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-sm sm:p-6">
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-500/10 text-sm font-semibold text-teal-300">1</span>
                <div>
                  <h2 className="text-lg font-semibold">Set up the box</h2>
                  <p className="mt-1 text-sm leading-6 text-slate-400">
                    The box is the most the agent can ever spend. You choose the budget, when a human must
                    approve, and which shops it may pay. Pressing the button again refills the box.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-sm font-medium text-slate-300">Box budget (₹)</span>
                  <input
                    type="number"
                    value={budgetInput}
                    onChange={(e) => setBudgetInput(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 outline-none transition-colors duration-200 placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-slate-300">Auto-approve up to (₹)</span>
                  <input
                    type="number"
                    value={approvalInput}
                    onChange={(e) => setApprovalInput(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 outline-none transition-colors duration-200 placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                  />
                </label>
              </div>

              <div>
                <span className="text-sm font-medium text-slate-300">Shops this box may pay</span>
                <div className="mt-3 flex flex-wrap gap-3">
                  {SHOPS.map((s) => (
                    <label key={s} className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-300 transition hover:border-slate-600">
                      <input
                        type="checkbox"
                        checked={!!shops[s]}
                        onChange={(e) => setShops({ ...shops, [s]: e.target.checked })}
                        className="accent-teal-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400"
                      />
                      <span className="font-mono text-xs">{s}</span>
                    </label>
                  ))}
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-400">
                  The demo cab is sold by shop_a. Untick it to see the payment get blocked.
                </p>
              </div>

              <button
                onClick={doSetup}
                className="rounded-lg bg-teal-500 px-4 py-2.5 text-sm font-medium text-slate-950 transition-colors duration-200 hover:bg-teal-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Create box and agent
              </button>
              {setup && (
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.06] px-3 py-2.5 text-sm text-slate-300">
                  <span className="font-medium text-emerald-300">Box ready</span>
                  <span> · agent </span>
                  <span className="font-mono text-xs">{setup.agent_id}</span>
                  <span> · box </span>
                  <span className="font-mono text-xs">{setup.box_id}</span>
                </div>
              )}
              {error && (
                <p className="rounded-lg border border-rose-500/20 bg-rose-500/[0.06] px-3 py-2 text-sm text-rose-300">
                  {error}
                </p>
              )}
            </section>

            <section className="space-y-5 rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-sm sm:p-6">
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-500/10 text-sm font-semibold text-teal-300">2</span>
                <div>
                  <h2 className="text-lg font-semibold">Negotiate</h2>
                  <p className="mt-1 text-sm text-slate-400">Choose what the agent should buy and set its price ceiling.</p>
                </div>
              </div>

              {box && (
                <div className="rounded-xl border border-slate-700 bg-slate-950 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Box money left</p>
                      <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-100">
                        ₹{box.remaining}<span className="text-sm font-normal text-slate-400"> / ₹{box.budget}</span>
                      </p>
                    </div>
                    <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-300">
                      Wallet balance
                    </span>
                  </div>
                  <div className="mt-3 h-3 overflow-hidden rounded-full border border-slate-700 bg-slate-800 p-0.5">
                    <div
                      className={"h-full rounded-full transition-all duration-200 " + meterColor}
                      style={{ width: pct + "%" }}
                    />
                  </div>
                  <div className="mt-2 flex flex-col gap-1 text-xs text-slate-400 sm:flex-row sm:justify-between">
                    <span>Auto-approves up to ₹{box.approval_above}</span>
                    <span className="truncate">May pay: {box.merchants.join(", ")}</span>
                  </div>
                </div>
              )}
              {!box && (
                <div className="rounded-lg border border-dashed border-slate-700 bg-slate-950/60 px-4 py-3 text-sm text-slate-400">
                  Create a box in step 1 to see its wallet balance here.
                </div>
              )}

              <label className="block">
                <span className="text-sm font-medium text-slate-300">Service to buy</span>
                <select
                  value={serviceId}
                  onChange={(e) => setServiceId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 outline-none transition-colors duration-200 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} · listed ₹{s.list_price} · {s.strategy} seller
                    </option>
                  ))}
                </select>
              </label>
              <div className="space-y-3">
                <label className="block text-sm font-medium text-slate-300">Maximum price the agent may pay</label>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-400">₹</span>
                    <input
                      type="number"
                      value={maxPrice}
                      onChange={(e) => setMaxPrice(Number(e.target.value))}
                      className="w-32 rounded-lg border border-slate-700 bg-slate-950 py-2.5 pl-7 pr-3 font-mono text-sm tabular-nums text-slate-100 outline-none transition-colors duration-200 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                    />
                  </div>
                  <button
                    onClick={negotiate}
                    disabled={!setup || busy || !serviceId}
                    className="inline-flex items-center gap-2 rounded-lg bg-teal-500 px-4 py-2.5 text-sm font-medium text-slate-950 transition-colors duration-200 hover:bg-teal-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-950/30 border-t-slate-950" />}
                    {busy ? "Negotiating..." : "Start negotiation"}
                  </button>
                </div>
              </div>
              {limitedByBox && (
                <p className="rounded-lg border border-amber-500/20 bg-amber-500/[0.06] px-3 py-2 text-sm text-amber-300">
                  The box only has ₹{box.remaining} left, so the agent can spend at most that.
                </p>
              )}
              {!setup && <p className="text-sm text-amber-300">Set up the box in step 1 to begin.</p>}
            </section>

            <section className="space-y-4 rounded-xl border border-rose-500/25 bg-rose-500/[0.04] p-5 shadow-sm sm:p-6">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-500/20 bg-rose-500/10 text-rose-300">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 3 21 20H3L12 3Z" />
                    <path d="M12 9v4m0 3h.01" />
                  </svg>
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-rose-300">Attack simulator</p>
                  <h2 className="mt-1 text-lg font-semibold text-slate-100">Try to break the rules</h2>
                  <p className="mt-1 text-sm leading-6 text-slate-400">
                    Make the agent misbehave on purpose and watch the guard block it. These show up as alerts on
                    the Dashboard.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => tryGuard("key")}
                  disabled={!box}
                  className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-200 transition-colors duration-200 hover:bg-rose-500/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Use a wrong secret key
                </button>
                <button
                  onClick={() => tryGuard("shop")}
                  disabled={!box}
                  className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-200 transition-colors duration-200 hover:bg-rose-500/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Pay a shop not on the list
                </button>
                <button
                  onClick={() => tryGuard("over")}
                  disabled={!box}
                  className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-200 transition-colors duration-200 hover:bg-rose-500/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Spend more than the box has
                </button>
              </div>
              {!box && <p className="text-sm text-amber-300">Set up the box in step 1 to run a simulation.</p>}
              <div className="space-y-2">
                {guard.map((g, i) => (
                  <div key={i} className="flex flex-col justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm sm:flex-row sm:items-center">
                    <span className="text-slate-300">{g.label}</span>
                    <span className={g.decision === "blocked" ? "font-mono text-rose-300" : "font-mono text-emerald-300"}>
                      {g.decision} ({g.reason})
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section className="space-y-5 rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-sm sm:p-6 lg:sticky lg:top-6">
            <div className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-500/10 text-sm font-semibold text-teal-300">3</span>
              <div>
                <h2 className="text-lg font-semibold">Result</h2>
                <p className="mt-1 text-sm text-slate-400">Follow each offer and review the final decision.</p>
              </div>
            </div>

            {result && rounds.length > 0 ? (
              <>
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-100">Live balance</h3>
                      <p className="mt-1 text-xs text-slate-400">Seller ask vs. buyer offer</p>
                    </div>
                    <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-400 transition-colors duration-200">
                      {busy ? "LIVE" : dealt ? "BALANCED" : finished ? "COMPLETE" : "IN PROGRESS"}
                    </span>
                  </div>
                  <svg viewBox="0 0 600 230" className="mt-3 w-full overflow-visible">
                    <defs>
                      <filter id="scaleGlow" x="-100%" y="-100%" width="300%" height="300%">
                        <feGaussianBlur stdDeviation="6" />
                      </filter>
                    </defs>
                    <line x1="300" y1="60" x2="300" y2="205" stroke="#334155" strokeWidth="7" strokeLinecap="round" />
                    <rect x="240" y="205" width="120" height="10" rx="5" fill="#334155" />
                    <circle cx="300" cy="60" r="20" fill="#4ade80" opacity={pulse * 0.45} filter="url(#scaleGlow)" />
                    <circle cx="300" cy="60" r="12" fill={beamColor} opacity="0.12" />
                    <circle cx="300" cy="60" r="7" fill={beamColor} />

                    <g style={{ transform: "rotate(" + (animatedAngle + wobble) + "deg)", transformOrigin: "300px 60px", willChange: "transform" }}>
                      <line x1={300 - L} y1="60" x2={300 + L} y2="60" stroke={beamColor} strokeWidth="8" strokeLinecap="round" />
                    </g>

                    <g style={{ transform: "translate(" + lx + "px," + ly + "px)", willChange: "transform" }}>
                      <line x1="0" y1="0" x2="-48" y2="62" stroke="#64748b" strokeWidth="2" />
                      <line x1="0" y1="0" x2="48" y2="62" stroke="#64748b" strokeWidth="2" />
                      <rect x="-58" y="62" width="116" height="12" rx="6" fill="#fb7185" />
                      <text x="0" y="98" textAnchor="middle" fill="#fda4af" fontSize="15" fontWeight="600">
                        {sellerVal !== undefined ? "Seller ₹" + Math.round(sellerAmount) : "Seller"}
                      </text>
                    </g>

                    <g style={{ transform: "translate(" + rx + "px," + ry + "px)", willChange: "transform" }}>
                      <line x1="0" y1="0" x2="-48" y2="62" stroke="#64748b" strokeWidth="2" />
                      <line x1="0" y1="0" x2="48" y2="62" stroke="#64748b" strokeWidth="2" />
                      <rect x="-58" y="62" width="116" height="12" rx="6" fill="#34d399" />
                      <text x="0" y="98" textAnchor="middle" fill="#6ee7b7" fontSize="15" fontWeight="600">
                        {buyerVal !== undefined ? "Buyer ₹" + Math.round(buyerAmount) : "Buyer"}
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
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 sm:p-5">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">Price graph</h3>
                    <p className="mt-1 text-xs text-slate-400">Offers across negotiation rounds</p>
                  </div>
                  <svg viewBox={"0 0 " + W + " " + H} className="mt-3 w-full">
                    <defs>
                      <filter id="dealGlow" x="-100%" y="-100%" width="300%" height="300%">
                        <feGaussianBlur stdDeviation="5" result="blur" />
                        <feMerge>
                          <feMergeNode in="blur" />
                          <feMergeNode in="SourceGraphic" />
                        </feMerge>
                      </filter>
                    </defs>
                    {ticks.map((t, k) => (
                      <g key={k}>
                        <line x1={padL} y1={gy(t)} x2={W - padR} y2={gy(t)} stroke="#334155" strokeWidth="1" />
                        <text x={padL - 8} y={gy(t) + 4} textAnchor="end" fill="#94a3b8" fontSize="11">
                          ₹{Math.round(t)}
                        </text>
                      </g>
                    ))}
                    {[0, 1, 2, 3, 4].map((i) => (
                      <text key={i} x={gx(i)} y={H - 14} textAnchor="middle" fill="#94a3b8" fontSize="11">
                        Round {i + 1}
                      </text>
                    ))}

                    {shown > 0 && <polyline points={sellerPts} fill="none" stroke="#fb7185" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
                    {shown > 0 && <polyline points={buyerPts} fill="none" stroke="#34d399" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}

                    {rounds.slice(0, shown).map((r, i) => (
                      <g
                        key={i}
                        transform={"translate(" + gx(i) + " " + gy(r.seller_offer) + ") scale(" + (0.65 + 0.35 * Math.min(1, Math.max(0, dotProgress - i))) + ")"}
                        opacity={Math.min(1, Math.max(0, dotProgress - i))}
                        style={{ willChange: "transform, opacity" }}
                      >
                        <circle cx={0} cy={0} r="5" fill="#fb7185" stroke="#0f172a" strokeWidth="2" />
                      </g>
                    ))}
                    {rounds.slice(0, shown).map((r, i) => (
                      <g
                        key={"buyer-" + i}
                        transform={"translate(" + gx(i) + " " + gy(r.buyer_offer) + ") scale(" + (0.65 + 0.35 * Math.min(1, Math.max(0, dotProgress - i))) + ")"}
                        opacity={Math.min(1, Math.max(0, dotProgress - i))}
                        style={{ willChange: "transform, opacity" }}
                      >
                        <circle cx={0} cy={0} r="5" fill="#34d399" stroke="#0f172a" strokeWidth="2" />
                      </g>
                    ))}

                    {dealt && (
                      <g
                        opacity={dealProgress}
                        transform={"translate(" + padL + " " + gy(result.price) + ") scale(" + dealProgress + " 1) translate(" + -padL + " " + -gy(result.price) + ")"}
                        style={{ willChange: "transform, opacity" }}
                      >
                        <line x1={padL} y1={gy(result.price)} x2={W - padR} y2={gy(result.price)}
                          stroke="#fbbf24" strokeWidth="2" strokeDasharray="6 5" opacity="0.8" />
                      </g>
                    )}
                    {dealt && (
                      <>
                        <g
                          transform={"translate(" + gx(lastIdx) + " " + gy(result.price) + ") scale(" + (0.72 + 0.28 * dealProgress + 0.16 * Math.sin(Math.PI * dealProgress)) + ")"}
                          opacity={dealProgress}
                          style={{ willChange: "transform, opacity" }}
                        >
                          <circle cx="0" cy="0" r="11" fill="#fbbf24" opacity="0.14" />
                          <circle cx="0" cy="0" r="6" fill="#fbbf24" filter="url(#dealGlow)" />
                        </g>
                        <g opacity={dealProgress}>
                          <rect x={W - padR - 94} y={gy(result.price) - 28} width="94" height="22" rx="11" fill="#78350f" opacity="0.72" />
                          <text x={W - padR - 47} y={gy(result.price) - 13} textAnchor="middle" fill="#fde68a" fontSize="11" fontWeight="700">
                            Deal ₹{result.price}
                          </text>
                        </g>
                      </>
                    )}
                  </svg>
                  <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs">
                    <span className="inline-flex items-center gap-2 text-rose-300"><span className="h-2 w-2 rounded-full bg-rose-400" />Seller asks</span>
                    <span className="inline-flex items-center gap-2 text-emerald-300"><span className="h-2 w-2 rounded-full bg-emerald-400" />Buyer offers</span>
                    <span className="inline-flex items-center gap-2 text-amber-300"><span className="w-4 border-t border-dashed border-amber-400" />Final price</span>
                  </div>
                </div>
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/60 px-5 py-10 text-center">
                <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-slate-400">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 18h16M6 15l4-5 3 3 5-7" />
                    <circle cx="18" cy="6" r="1" />
                  </svg>
                </span>
                <p className="mt-3 text-sm font-medium text-slate-200">{result ? "No rounds to visualize" : "Your result will appear here"}</p>
                <p className="mt-1 text-sm text-slate-400">
                  {result ? "Review the decision below." : "Complete steps 1 and 2 to watch offers move in real time."}
                </p>
              </div>
            )}

            {result && (
              <div className="space-y-4">
                {rounds.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-slate-200">
                      Negotiation rounds{result.strategy ? " · " + result.strategy + " seller" : ""}
                    </h3>
                    {rounds.slice(0, shown).map((r, index) => {
                      const reveal = Math.min(1, Math.max(0, roundListProgress - index));
                      return (
                      <div
                        key={r.round}
                        style={{
                          opacity: reveal,
                          transform: "translateY(" + (1 - reveal) * 6 + "px)",
                          willChange: "transform, opacity",
                        }}
                        className="grid grid-cols-1 gap-2 rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm sm:grid-cols-[auto_1fr_1fr] sm:items-center sm:gap-4"
                      >
                        <span className="font-medium text-slate-200">Round {r.round}</span>
                        <span className="text-rose-300">Seller asks ₹{r.seller_offer}</span>
                        <span className="text-emerald-300 sm:text-right">Buyer offers ₹{r.buyer_offer}</span>
                      </div>
                    )})}
                  </div>
                )}

                {(finished || rounds.length === 0) && result.result === "no_deal" && (
                  <div className="space-y-2 rounded-xl border border-rose-500/30 bg-rose-500/[0.07] p-5 transition-colors duration-200">
                    <div className="flex items-start gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-500/10 text-rose-300">
                        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                          <path d="m7 7 10 10M17 7 7 17" />
                        </svg>
                      </span>
                      <div>
                        <p className="text-lg font-semibold text-rose-200">No deal</p>
                        <p className="mt-1 text-sm text-rose-200/80">{result.reason}.</p>
                      </div>
                    </div>
                    {String(result.reason).includes("budget") && (
                      <div className="border-t border-rose-500/15 pt-3 text-sm text-rose-200/70">Press &quot;Create box and agent&quot; to refill the box.</div>
                    )}
                  </div>
                )}

                {result.result === "blocked" && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/[0.07] p-5 text-sm leading-6 text-rose-200">
                    <span className="font-semibold">Blocked:</span> {result.reason}. If you reset the database, press &quot;Create box and agent&quot; again.
                  </div>
                )}

                {result.result === "failed" && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/[0.07] p-5 text-sm text-rose-200">{result.reason}</div>
                )}

                {dealt && (
                  <div className={
                    "space-y-3 rounded-xl border p-5 shadow-sm transition-colors duration-200 " +
                    (pay?.decision === "needs_approval"
                      ? "border-amber-500/30 bg-amber-500/[0.07]"
                      : pay?.decision === "approved"
                      ? "border-emerald-500/30 bg-emerald-500/[0.07]"
                      : "border-rose-500/30 bg-rose-500/[0.07]")
                  }>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className={"text-xs font-semibold uppercase tracking-wider " + (pay?.decision === "needs_approval" ? "text-amber-300" : pay?.decision === "approved" ? "text-emerald-300" : "text-rose-300")}>
                          {pay?.decision === "needs_approval" ? "Human review required" : "Negotiation complete"}
                        </p>
                        <div className={"mt-1 text-2xl font-semibold tracking-tight " + (pay?.decision === "needs_approval" ? "text-amber-200" : pay?.decision === "approved" ? "text-emerald-200" : "text-rose-200")}>
                          {pay?.decision === "needs_approval" ? "Deal needs approval" : "Deal at ₹" + result.price}
                        </div>
                      </div>
                      <span className={"rounded-full px-3 py-1.5 font-mono text-xs font-semibold transition-colors duration-200 " + (pay?.decision === "needs_approval" ? "bg-amber-500/10 text-amber-200" : pay?.decision === "approved" ? "bg-emerald-500/10 text-emerald-200" : "bg-rose-500/10 text-rose-200")}>
                        ₹{result.price}
                      </span>
                    </div>
                    <div className="border-t border-current/10 pt-3 text-sm text-slate-300">
                      Payment check:{" "}
                      <span
                        className={
                          "font-mono font-medium " +
                          (pay?.decision === "approved"
                            ? "text-emerald-300"
                            : pay?.decision === "needs_approval"
                            ? "text-amber-300"
                            : "text-rose-300")
                        }
                      >
                        {pay?.decision}
                      </span>{" "}
                      <span className="text-slate-400">({pay?.reason})</span>
                    </div>
                    {pay?.decision === "needs_approval" && (
                      <Link href="/approvals" className="inline-flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm font-medium text-amber-200 transition-colors duration-200 hover:bg-amber-500/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300">
                        Go to Approvals to decide
                        <span aria-hidden="true">→</span>
                      </Link>
                    )}
                  </div>
                )}

                {busy && (
                  <p className="rounded-lg border border-teal-500/20 bg-teal-500/[0.05] px-3 py-2 text-sm text-teal-200">
                    Offers are updating. The result will appear when the negotiation finishes.
                  </p>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}