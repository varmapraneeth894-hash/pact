import hashlib, json, sqlite3, time
from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI()
db = sqlite3.connect("pact.db", check_same_thread=False)
db.execute("CREATE TABLE IF NOT EXISTS boxes (id TEXT PRIMARY KEY, budget REAL, spent REAL, merchants TEXT, approval_above REAL)")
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

class Payment(BaseModel):
    box_id: str
    merchant: str
    amount: float

@app.post("/boxes")
def create_box(b: Box):
    db.execute("INSERT OR REPLACE INTO boxes VALUES (?,?,?,?,?)",
               (b.id, b.budget, 0, ",".join(b.merchants), b.approval_above))
    db.commit()
    log({"event": "box_created", "box": b.id, "budget": b.budget})
    return {"ok": True}

@app.post("/pay")
def pay(p: Payment):
    box = db.execute("SELECT budget, spent, merchants, approval_above FROM boxes WHERE id=?", (p.box_id,)).fetchone()
    if not box:
        decision, reason = "blocked", "unknown box"
    else:
        budget, spent, merchants, approval_above = box
        if p.merchant not in merchants.split(","):
            decision, reason = "blocked", "merchant not allowed"
        elif spent + p.amount > budget:
            decision, reason = "blocked", "over budget"
        elif p.amount > approval_above:
            decision, reason = "needs_approval", "above auto-approve limit"
        else:
            decision, reason = "approved", "within all rules"
            db.execute("UPDATE boxes SET spent = spent + ? WHERE id=?", (p.amount, p.box_id))
            db.commit()
    log({"event": "payment_attempt", "box": p.box_id, "merchant": p.merchant,
         "amount": p.amount, "decision": decision, "reason": reason})
    return {"decision": decision, "reason": reason}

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