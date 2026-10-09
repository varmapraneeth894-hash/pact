"use client";
import { useEffect, useState } from "react";
import Nav from "../Nav";

const API = "http://127.0.0.1:8000";

const STRATEGIES: Record<string, string> = {
  steady: "Steady: drops the price by the same amount every round",
  stubborn: "Stubborn: holds the price high, gives in late",
  flexible: "Flexible: drops the price fast at the start",
};

export default function Seller() {
  const [name, setName] = useState("Hotel room");
  const [merchant, setMerchant] = useState("shop_a");
  const [listPrice, setListPrice] = useState(1000);
  const [floor, setFloor] = useState(700);
  const [strategy, setStrategy] = useState("steady");
  const [msg, setMsg] = useState("");
  const [services, setServices] = useState<any[]>([]);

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
    <main className="min-h-screen bg-slate-950 text-slate-100 p-8">
      <div className="max-w-3xl mx-auto space-y-8">
        <Nav />
        <h1 className="text-3xl font-bold">Seller</h1>

        <section className="bg-slate-900 rounded-lg p-5 space-y-4">
          <h2 className="text-xl font-semibold">List a service</h2>
          <p className="text-slate-400 text-sm">
            The minimum price is secret. Buyers see only the listed price and never learn the minimum.
          </p>

          <label className="block">
            <span className="text-slate-300">Service name</span>
            <input value={name} onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full bg-slate-800 border border-slate-700 rounded px-3 py-2" />
          </label>

          <label className="block">
            <span className="text-slate-300">Shop</span>
            <select value={merchant} onChange={(e) => setMerchant(e.target.value)}
              className="mt-1 w-full bg-slate-800 border border-slate-700 rounded px-3 py-2">
              <option value="shop_a">shop_a (allowed in the demo box)</option>
              <option value="shop_b">shop_b (not allowed, payments get blocked)</option>
            </select>
          </label>

          <div className="flex gap-4">
            <label className="block flex-1">
              <span className="text-slate-300">Listed price (₹)</span>
              <input type="number" value={listPrice} onChange={(e) => setListPrice(Number(e.target.value))}
                className="mt-1 w-full bg-slate-800 border border-slate-700 rounded px-3 py-2" />
            </label>
            <label className="block flex-1">
              <span className="text-slate-300">Secret minimum (₹)</span>
              <input type="number" value={floor} onChange={(e) => setFloor(Number(e.target.value))}
                className="mt-1 w-full bg-slate-800 border border-slate-700 rounded px-3 py-2" />
            </label>
          </div>

          <label className="block">
            <span className="text-slate-300">Bargaining style</span>
            <select value={strategy} onChange={(e) => setStrategy(e.target.value)}
              className="mt-1 w-full bg-slate-800 border border-slate-700 rounded px-3 py-2">
              {Object.keys(STRATEGIES).map((k) => (
                <option key={k} value={k}>{STRATEGIES[k]}</option>
              ))}
            </select>
          </label>

          <button onClick={save} className="bg-blue-600 hover:bg-blue-500 px-4 py-2 rounded font-semibold">
            List service
          </button>
          {msg && <p className="text-sm text-slate-300">{msg}</p>}
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">Listed services ({services.length})</h2>
          <div className="space-y-2">
            {services.map((s) => (
              <div key={s.id} className="bg-slate-900 rounded p-3 flex justify-between">
                <span>{s.name} · {s.merchant}</span>
                <span className="text-slate-400">₹{s.list_price} · {s.strategy}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}