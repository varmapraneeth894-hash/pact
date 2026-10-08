import hashlib, hmac, json, secrets, sqlite3, time
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

db = sqlite3.connect("pact.db", check_same_thread=False)
db.execute("CREATE TABLE IF NOT EXISTS boxes (id TEXT PRIMARY KEY, budget REAL, spent REAL, merchants TEXT, approval_above REAL)")
db.execute("CREATE TABLE IF NOT EXISTS agents (id TEXT PRIMARY KEY, box_id TEXT, api_key TEXT)")
db.execute("CREATE TABLE IF NOT EXISTS services (id TEXT PRIMARY KEY, merchant TEXT, name TEXT, list_price REAL, floor REAL)")
db.execute("CREATE TABLE IF NOT EXISTS ledger (id INTEGER PRIMARY KEY AUTOINCREMENT, ts REAL, data TEXT, prev_hash TEXT, hash TEXT)")


def log(event: dict):
    row = db.execute("SELECT hash FROM ledger ORDER BY id DESC LIMIT 1").fetchone()
    prev = row[0] if row else "GENESIS"
    data = json.dumps(event, sort_keys=True)
    h = hashlib.sha256((prev + data).encode()).hexdigest()
    db.execute("INSERT INTO ledger (ts, data, prev_hash, hash) VALUES (?,?,?,?)", (time.time(), data, prev, h))
    db.commit()


class Box(BaseModel):
    id: str
    budget: float
    merchants: list[str]
    approval_above: float


class Agent(BaseModel):
    id: str
    box_id: str


class Payment(BaseModel):
    agent_id: str
    api_key: str
    merchant: str
    amount: float


class Service(BaseModel):
    id: str
    merchant: str
    name: str
    list_price: float
    floor: float


class Negotiation(BaseModel):
    agent_id: str
    api_key: str
    service_id: str
    max_price: float


@app.post("/boxes")
def create_box(b: Box):
    db.execute("INSERT OR REPLACE INTO boxes VALUES (?,?,?,?,?)",
               (b.id, b.budget, 0, ",".join(b.merchants), b.approval_above))
    db.commit()
    log({"event": "box_created", "box": b.id, "budget": b.budget})
    return {"ok": True}


@app.post("/agents")
def register_agent(a: Agent):
    box = db.execute("SELECT id FROM boxes WHERE id=?", (a.box_id,)).fetchone()
    if not box:
        return {"ok": False, "reason": "box does not exist"}
    key = secrets.token_hex(16)
    db.execute("INSERT OR REPLACE INTO agents VALUES (?,?,?)", (a.id, a.box_id, key))
    db.commit()
    log({"event": "agent_registered", "agent": a.id, "box": a.box_id})
    return {"ok": True, "agent_id": a.id, "api_key": key}


@app.post("/pay")
def pay(p: Payment):
    agent = db.execute("SELECT box_id, api_key FROM agents WHERE id=?", (p.agent_id,)).fetchone()
    if not agent or not hmac.compare_digest(agent[1], p.api_key):
        log({"event": "payment_attempt", "agent": p.agent_id, "merchant": p.merchant,
             "amount": p.amount, "decision": "blocked", "reason": "unknown agent or wrong key"})
        return {"decision": "blocked", "reason": "unknown agent or wrong key"}

    box_id = agent[0]
    budget, spent, merchants, approval_above = db.execute(
        "SELECT budget, spent, merchants, approval_above FROM boxes WHERE id=?", (box_id,)).fetchone()

    if p.merchant not in merchants.split(","):
        decision, reason = "blocked", "merchant not allowed"
    elif spent + p.amount > budget:
        decision, reason = "blocked", "over budget"
    elif p.amount > approval_above:
        decision, reason = "needs_approval", "above auto-approve limit"
    else:
        decision, reason = "approved", "within all rules"
        db.execute("UPDATE boxes SET spent = spent + ? WHERE id=?", (p.amount, box_id))
        db.commit()
    log({"event": "payment_attempt", "agent": p.agent_id, "box": box_id, "merchant": p.merchant,
         "amount": p.amount, "decision": decision, "reason": reason})
    return {"decision": decision, "reason": reason}


@app.post("/services")
def add_service(s: Service):
    db.execute("INSERT OR REPLACE INTO services VALUES (?,?,?,?,?)",
               (s.id, s.merchant, s.name, s.list_price, s.floor))
    db.commit()
    log({"event": "service_listed", "service": s.id, "merchant": s.merchant, "list_price": s.list_price})
    return {"ok": True}


@app.post("/negotiate")
def negotiate(n: Negotiation):
    agent = db.execute("SELECT api_key FROM agents WHERE id=?", (n.agent_id,)).fetchone()
    if not agent or not hmac.compare_digest(agent[0], n.api_key):
        log({"event": "negotiation", "agent": n.agent_id, "result": "blocked",
             "reason": "unknown agent or wrong key"})
        return {"result": "blocked", "reason": "unknown agent or wrong key"}

    svc = db.execute("SELECT merchant, list_price, floor FROM services WHERE id=?", (n.service_id,)).fetchone()
    if not svc:
        return {"result": "failed", "reason": "service not found"}
    merchant, list_price, floor = svc

    if n.max_price < floor:
        log({"event": "negotiation", "agent": n.agent_id, "service": n.service_id, "result": "no_deal",
             "reason": "buyer maximum is below seller minimum"})
        return {"result": "no_deal", "reason": "buyer maximum is below seller minimum"}

    rounds = 5
    start = n.max_price * 0.5
    price = None
    for r in range(1, rounds + 1):
        t = r / rounds
        seller_offer = round(list_price - (list_price - floor) * t, 2)
        buyer_offer = round(start + (n.max_price - start) * t, 2)
        log({"event": "negotiation_round", "agent": n.agent_id, "service": n.service_id,
             "round": r, "seller_offer": seller_offer, "buyer_offer": buyer_offer})
        if buyer_offer >= seller_offer:
            price = round((buyer_offer + seller_offer) / 2, 2)
            break

    log({"event": "negotiation", "agent": n.agent_id, "service": n.service_id,
         "result": "deal", "price": price})
    payment = pay(Payment(agent_id=n.agent_id, api_key=n.api_key, merchant=merchant, amount=price))
    return {"result": "deal", "price": price, "payment": payment}


@app.get("/ledger")
def ledger():
    return db.execute("SELECT id, data, hash FROM ledger").fetchall()


@app.get("/verify")
def verify():
    prev = "GENESIS"
    for id_, data, ph, h in db.execute("SELECT id, data, prev_hash, hash FROM ledger"):
        if ph != prev or hashlib.sha256((prev + data).encode()).hexdigest() != h:
            return {"valid": False, "broken_at": id_}
        prev = h
    return {"valid": True}


@app.get("/alerts")
def alerts():
    rows = db.execute("SELECT ts, data FROM ledger ORDER BY id").fetchall()
    found = []
    recent = {}
    for ts, data in rows:
        e = json.loads(data)
        if e.get("event") != "payment_attempt":
            continue
        agent = e.get("agent")
        reason = e.get("reason")
        if reason == "unknown agent or wrong key":
            found.append({"agent": agent, "type": "bad_credentials",
                          "detail": "payment attempted with a wrong key or unknown agent"})
        elif reason == "merchant not allowed":
            found.append({"agent": agent, "type": "unlisted_merchant",
                          "detail": "tried to pay " + str(e.get("merchant")) + ", which is not on the allowlist"})
        elif reason == "over budget":
            found.append({"agent": agent, "type": "over_budget",
                          "detail": "tried to spend more than the box has left"})
        times = recent.setdefault(agent, [])
        times.append(ts)
        times[:] = [t for t in times if ts - t <= 60]
        if len(times) == 5:
            found.append({"agent": agent, "type": "high_frequency",
                          "detail": "5 payment attempts within 60 seconds"})
    return {"count": len(found), "alerts": found}