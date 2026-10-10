import hashlib, hmac, json, os, secrets, sqlite3, time
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

try:
    from dotenv import load_dotenv
    load_dotenv()
except Exception:
    pass

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

db = sqlite3.connect("pact.db", check_same_thread=False)
db.execute("CREATE TABLE IF NOT EXISTS boxes (id TEXT PRIMARY KEY, budget REAL, spent REAL, merchants TEXT, approval_above REAL)")
try:
    db.execute("ALTER TABLE boxes ADD COLUMN closed INTEGER DEFAULT 0")
except sqlite3.OperationalError:
    pass
db.execute("CREATE TABLE IF NOT EXISTS wallet (id TEXT PRIMARY KEY, balance REAL)")
db.execute("INSERT OR IGNORE INTO wallet (id, balance) VALUES ('main', 2000)")
db.execute("CREATE TABLE IF NOT EXISTS agents (id TEXT PRIMARY KEY, box_id TEXT, api_key TEXT)")
db.execute("CREATE TABLE IF NOT EXISTS services (id TEXT PRIMARY KEY, merchant TEXT, name TEXT, list_price REAL, floor REAL)")
try:
    db.execute("ALTER TABLE services ADD COLUMN strategy TEXT DEFAULT 'steady'")
except sqlite3.OperationalError:
    pass
db.execute("CREATE TABLE IF NOT EXISTS approvals (id INTEGER PRIMARY KEY AUTOINCREMENT, agent_id TEXT, box_id TEXT, merchant TEXT, amount REAL, status TEXT, ts REAL)")
db.execute("CREATE TABLE IF NOT EXISTS ledger (id INTEGER PRIMARY KEY AUTOINCREMENT, ts REAL, data TEXT, prev_hash TEXT, hash TEXT)")
db.execute("CREATE TABLE IF NOT EXISTS anchors (id INTEGER PRIMARY KEY AUTOINCREMENT, ts REAL, ledger_id INTEGER, hash TEXT, mode TEXT, tx_hash TEXT, network TEXT, note TEXT)")
db.commit()

SEPOLIA_EXPLORER = "https://sepolia.etherscan.io/tx/"


def log(event: dict):
    row = db.execute("SELECT hash FROM ledger ORDER BY id DESC LIMIT 1").fetchone()
    prev = row[0] if row else "GENESIS"
    data = json.dumps(event, sort_keys=True)
    h = hashlib.sha256((prev + data).encode()).hexdigest()
    db.execute("INSERT INTO ledger (ts, data, prev_hash, hash) VALUES (?,?,?,?)", (time.time(), data, prev, h))
    db.commit()


# ---------------- wallet helpers (simulated money) ----------------

def wallet_balance():
    row = db.execute("SELECT balance FROM wallet WHERE id='main'").fetchone()
    return round(row[0], 2) if row else 0.0


def set_wallet(balance):
    db.execute("UPDATE wallet SET balance=? WHERE id='main'", (round(balance, 2),))


def box_remaining(budget, spent, closed):
    if closed:
        return 0.0
    return round(budget - spent, 2)


def fund_box(box_id, budget, merchants, approval_above):
    old = db.execute("SELECT budget, spent, closed FROM boxes WHERE id=?", (box_id,)).fetchone()
    refund = box_remaining(old[0], old[1], old[2]) if old else 0.0
    available = round(wallet_balance() + refund, 2)
    if budget > available:
        return False, f"the main wallet has only ₹{available:g} available, not enough to fund a ₹{budget:g} box"
    if refund > 0:
        log({"event": "wallet_refund", "box": box_id, "amount": refund})
    set_wallet(available - budget)
    db.execute(
        "INSERT OR REPLACE INTO boxes (id, budget, spent, merchants, approval_above, closed) VALUES (?,?,0,?,?,0)",
        (box_id, budget, ",".join(merchants), approval_above))
    db.commit()
    log({"event": "box_funded", "box": box_id, "amount": budget,
         "approval_above": approval_above, "merchants": merchants,
         "wallet_balance": wallet_balance()})
    return True, ""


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
    strategy: str = "steady"


class Negotiation(BaseModel):
    agent_id: str
    api_key: str
    service_id: str
    max_price: float


class Decision(BaseModel):
    approve: bool


class DemoSetup(BaseModel):
    budget: float = 500
    approval_above: float = 280
    merchants: list[str] = ["shop_a"]


class TopUp(BaseModel):
    amount: float


@app.get("/wallet")
def get_wallet():
    rows = db.execute("SELECT budget, spent, closed FROM boxes").fetchall()
    in_boxes = round(sum(box_remaining(b, s, c) for b, s, c in rows), 2)
    spent = round(sum(s for b, s, c in rows), 2)
    return {"ok": True, "balance": wallet_balance(), "in_boxes": in_boxes, "spent": spent}


@app.post("/wallet/topup")
def topup(t: TopUp):
    if t.amount < 1 or t.amount > 10000:
        return {"ok": False, "reason": "enter an amount between 1 and 10000"}
    set_wallet(wallet_balance() + t.amount)
    db.commit()
    log({"event": "wallet_topup", "amount": t.amount, "wallet_balance": wallet_balance()})
    return {"ok": True, "balance": wallet_balance()}


@app.post("/boxes")
def create_box(b: Box):
    if b.budget <= 0:
        return {"ok": False, "reason": "the box budget must be above 0"}
    ok, why = fund_box(b.id, b.budget, b.merchants, b.approval_above)
    if not ok:
        return {"ok": False, "reason": why}
    return {"ok": True, "wallet_balance": wallet_balance()}


@app.get("/boxes/{box_id}")
def get_box(box_id: str):
    row = db.execute(
        "SELECT id, budget, spent, merchants, approval_above, closed FROM boxes WHERE id=?", (box_id,)).fetchone()
    if not row:
        return {"ok": False, "reason": "box not found"}
    return {"ok": True, "id": row[0], "budget": row[1], "spent": row[2],
            "remaining": box_remaining(row[1], row[2], row[5]), "approval_above": row[4],
            "merchants": row[3].split(","), "closed": bool(row[5])}


@app.post("/boxes/{box_id}/close")
def close_box(box_id: str):
    row = db.execute("SELECT budget, spent, closed FROM boxes WHERE id=?", (box_id,)).fetchone()
    if not row:
        return {"ok": False, "reason": "box not found"}
    if row[2]:
        return {"ok": False, "reason": "box is already closed"}
    returned = box_remaining(row[0], row[1], 0)
    db.execute("UPDATE boxes SET closed=1 WHERE id=?", (box_id,))
    rejected = db.execute(
        "UPDATE approvals SET status='rejected' WHERE box_id=? AND status='pending'", (box_id,)).rowcount
    set_wallet(wallet_balance() + returned)
    db.commit()
    log({"event": "box_closed", "box": box_id, "amount": returned,
         "wallet_balance": wallet_balance(), "pending_approvals_rejected": rejected})
    return {"ok": True, "returned": returned, "wallet_balance": wallet_balance()}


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


@app.post("/demo/setup")
def demo_setup(s: DemoSetup = DemoSetup()):
    merchants = [m.strip() for m in s.merchants if m.strip()]
    if s.budget <= 0:
        return {"ok": False, "reason": "the box budget must be above 0"}
    if s.approval_above < 0:
        return {"ok": False, "reason": "the approval limit cannot be negative"}
    if not merchants:
        return {"ok": False, "reason": "pick at least one shop the box may pay"}

    ok, why = fund_box("cab-trip", s.budget, merchants, s.approval_above)
    if not ok:
        return {"ok": False, "reason": why}

    existing = db.execute("SELECT api_key FROM agents WHERE id=?", ("agent-1",)).fetchone()
    key = existing[0] if existing else secrets.token_hex(16)
    db.execute("INSERT OR REPLACE INTO agents VALUES (?,?,?)", ("agent-1", "cab-trip", key))
    db.execute(
        "INSERT OR REPLACE INTO services (id, merchant, name, list_price, floor, strategy) VALUES (?,?,?,?,?,?)",
        ("cab-1", "shop_a", "Airport cab", 400, 250, "steady"))
    db.commit()
    log({"event": "agent_registered", "agent": "agent-1", "box": "cab-trip"})
    log({"event": "service_listed", "service": "cab-1", "merchant": "shop_a", "list_price": 400})
    return {"ok": True, "agent_id": "agent-1", "api_key": key, "box_id": "cab-trip",
            "budget": s.budget, "approval_above": s.approval_above, "merchants": merchants,
            "service_id": "cab-1", "service_name": "Airport cab", "list_price": 400,
            "wallet_balance": wallet_balance()}


def process_payment(p: Payment, source: str):
    agent = db.execute("SELECT box_id, api_key FROM agents WHERE id=?", (p.agent_id,)).fetchone()
    if not agent or not hmac.compare_digest(agent[1], p.api_key):
        log({"event": "payment_attempt", "agent": p.agent_id, "merchant": p.merchant,
             "amount": p.amount, "decision": "blocked", "reason": "unknown agent or wrong key",
             "source": source})
        return {"decision": "blocked", "reason": "unknown agent or wrong key"}

    box_id = agent[0]
    budget, spent, merchants, approval_above, closed = db.execute(
        "SELECT budget, spent, merchants, approval_above, closed FROM boxes WHERE id=?", (box_id,)).fetchone()

    approval_id = None
    if closed:
        decision, reason = "blocked", "box is closed"
    elif p.merchant not in merchants.split(","):
        decision, reason = "blocked", "merchant not allowed"
    elif spent + p.amount > budget:
        decision, reason = "blocked", "over budget"
    elif p.amount > approval_above:
        decision, reason = "needs_approval", "above auto-approve limit"
        cur = db.execute(
            "INSERT INTO approvals (agent_id, box_id, merchant, amount, status, ts) VALUES (?,?,?,?,?,?)",
            (p.agent_id, box_id, p.merchant, p.amount, "pending", time.time()))
        db.commit()
        approval_id = cur.lastrowid
    else:
        decision, reason = "approved", "within all rules"
        db.execute("UPDATE boxes SET spent = spent + ? WHERE id=?", (p.amount, box_id))
        db.commit()
    log({"event": "payment_attempt", "agent": p.agent_id, "box": box_id, "merchant": p.merchant,
         "amount": p.amount, "decision": decision, "reason": reason, "source": source})
    result = {"decision": decision, "reason": reason}
    if approval_id:
        result["approval_id"] = approval_id
    return result


@app.post("/pay")
def pay(p: Payment):
    return process_payment(p, "direct")


@app.get("/approvals")
def list_approvals():
    rows = db.execute(
        "SELECT id, agent_id, box_id, merchant, amount, status FROM approvals ORDER BY id DESC").fetchall()
    return [{"id": r[0], "agent": r[1], "box": r[2], "merchant": r[3],
             "amount": r[4], "status": r[5]} for r in rows]


@app.post("/approvals/{approval_id}/decide")
def decide(approval_id: int, d: Decision):
    row = db.execute(
        "SELECT agent_id, box_id, merchant, amount, status FROM approvals WHERE id=?",
        (approval_id,)).fetchone()
    if not row:
        return {"ok": False, "reason": "approval not found"}
    agent_id, box_id, merchant, amount, status = row
    if status != "pending":
        return {"ok": False, "reason": "already " + status}

    reason = "human decision"
    if d.approve:
        budget, spent, closed = db.execute(
            "SELECT budget, spent, closed FROM boxes WHERE id=?", (box_id,)).fetchone()
        if closed:
            new_status, reason = "rejected", "box is closed"
        elif spent + amount > budget:
            new_status, reason = "rejected", "over budget at approval time"
        else:
            db.execute("UPDATE boxes SET spent = spent + ? WHERE id=?", (amount, box_id))
            new_status = "approved"
    else:
        new_status = "rejected"

    db.execute("UPDATE approvals SET status=? WHERE id=?", (new_status, approval_id))
    db.commit()
    log({"event": "approval_decision", "approval": approval_id, "agent": agent_id, "box": box_id,
         "merchant": merchant, "amount": amount, "decision": new_status, "reason": reason})
    return {"ok": True, "status": new_status}


@app.post("/services")
def add_service(s: Service):
    if s.floor > s.list_price:
        return {"ok": False, "reason": "minimum price cannot be above the listed price"}
    if s.strategy not in ("steady", "stubborn", "flexible"):
        return {"ok": False, "reason": "unknown strategy"}
    db.execute(
        "INSERT OR REPLACE INTO services (id, merchant, name, list_price, floor, strategy) VALUES (?,?,?,?,?,?)",
        (s.id, s.merchant, s.name, s.list_price, s.floor, s.strategy))
    db.commit()
    log({"event": "service_listed", "service": s.id, "merchant": s.merchant,
         "list_price": s.list_price, "strategy": s.strategy})
    return {"ok": True}


@app.get("/services")
def list_services():
    rows = db.execute("SELECT id, merchant, name, list_price, strategy FROM services").fetchall()
    return [{"id": r[0], "merchant": r[1], "name": r[2], "list_price": r[3],
             "strategy": r[4] or "steady"} for r in rows]


@app.post("/negotiate")
def negotiate(n: Negotiation):
    agent = db.execute("SELECT api_key, box_id FROM agents WHERE id=?", (n.agent_id,)).fetchone()
    if not agent or not hmac.compare_digest(agent[0], n.api_key):
        log({"event": "negotiation", "agent": n.agent_id, "result": "blocked",
             "reason": "unknown agent or wrong key"})
        return {"result": "blocked", "reason": "unknown agent or wrong key", "rounds": []}

    box = db.execute("SELECT budget, spent, closed FROM boxes WHERE id=?", (agent[1],)).fetchone()
    if not box:
        return {"result": "failed", "reason": "box not found", "rounds": []}
    remaining = box_remaining(box[0], box[1], box[2])
    effective_max = round(min(n.max_price, remaining), 2)

    svc = db.execute(
        "SELECT merchant, list_price, floor, strategy FROM services WHERE id=?", (n.service_id,)).fetchone()
    if not svc:
        return {"result": "failed", "reason": "service not found", "rounds": []}
    merchant, list_price, floor, strategy = svc
    strategy = strategy or "steady"

    if n.max_price < floor:
        log({"event": "negotiation", "agent": n.agent_id, "service": n.service_id, "result": "no_deal",
             "reason": "buyer maximum is below seller minimum"})
        return {"result": "no_deal", "reason": "buyer maximum is below seller minimum",
                "rounds": [], "strategy": strategy,
                "remaining_budget": remaining, "effective_max": effective_max}

    if effective_max < floor:
        log({"event": "negotiation", "agent": n.agent_id, "service": n.service_id, "result": "no_deal",
             "reason": "box does not have enough budget left for this service"})
        return {"result": "no_deal",
                "reason": "box does not have enough budget left for this service",
                "rounds": [], "strategy": strategy,
                "remaining_budget": remaining, "effective_max": effective_max}

    rounds = 5
    start = effective_max * 0.5
    price = None
    rounds_log = []
    for r in range(1, rounds + 1):
        t = r / rounds
        if strategy == "stubborn":
            st = t * t
        elif strategy == "flexible":
            st = t ** 0.5
        else:
            st = t
        seller_offer = round(list_price - (list_price - floor) * st, 2)
        buyer_offer = round(start + (effective_max - start) * t, 2)
        log({"event": "negotiation_round", "agent": n.agent_id, "service": n.service_id,
             "round": r, "seller_offer": seller_offer, "buyer_offer": buyer_offer})
        rounds_log.append({"round": r, "seller_offer": seller_offer, "buyer_offer": buyer_offer})
        if buyer_offer >= seller_offer:
            price = round(min((buyer_offer + seller_offer) / 2, list_price), 2)
            break

    if price is None:
        log({"event": "negotiation", "agent": n.agent_id, "service": n.service_id,
             "result": "no_deal", "reason": "no agreement within 5 rounds"})
        return {"result": "no_deal", "reason": "no agreement within 5 rounds",
                "rounds": rounds_log, "strategy": strategy,
                "remaining_budget": remaining, "effective_max": effective_max}

    log({"event": "negotiation", "agent": n.agent_id, "service": n.service_id,
         "result": "deal", "price": price})
    payment = process_payment(
        Payment(agent_id=n.agent_id, api_key=n.api_key, merchant=merchant, amount=price),
        "negotiation")
    return {"result": "deal", "price": price, "payment": payment,
            "rounds": rounds_log, "strategy": strategy,
            "remaining_budget": remaining, "effective_max": effective_max}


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
        source = e.get("source", "direct")
        if reason == "unknown agent or wrong key":
            found.append({"agent": agent, "type": "bad_credentials",
                          "detail": "payment attempted with a wrong key or unknown agent"})
        elif reason == "merchant not allowed":
            found.append({"agent": agent, "type": "unlisted_merchant",
                          "detail": "tried to pay " + str(e.get("merchant")) + ", which is not on the allowlist"})
        elif reason == "over budget" and source == "direct":
            found.append({"agent": agent, "type": "over_budget",
                          "detail": "tried to spend more than the box has left"})
        elif reason == "box is closed" and source == "direct":
            found.append({"agent": agent, "type": "closed_box",
                          "detail": "tried to pay from a box that was already closed"})
        times = recent.setdefault(agent, [])
        times.append(ts)
        times[:] = [t for t in times if ts - t <= 60]
        if len(times) == 5:
            found.append({"agent": agent, "type": "high_frequency",
                          "detail": "5 payment attempts within 60 seconds"})
    return {"count": len(found), "alerts": found}


# ---------------------------------------------------------------
# Anchoring: save the log's latest fingerprint outside the chain of
# entries. On the blockchain if the wallet has test coins, otherwise
# locally (clearly labelled).
# ---------------------------------------------------------------

def try_anchor_on_chain(hash_hex: str):
    key = os.getenv("PRIVATE_KEY")
    rpc = os.getenv("RPC_URL")
    if not key or not rpc:
        return None, "no wallet is set up in backend/.env"
    try:
        from web3 import Web3
    except Exception:
        return None, "the web3 library is not installed"
    try:
        w3 = Web3(Web3.HTTPProvider(rpc, request_kwargs={"timeout": 20}))
        acct = w3.eth.account.from_key(key)
        balance = w3.eth.get_balance(acct.address)
        if balance == 0:
            return None, "the wallet has no test coins yet"
        gas_price = int(w3.eth.gas_price * 1.2)
        gas_limit = 40000
        if balance < gas_limit * gas_price:
            return None, "the wallet balance is too low to pay the network fee"
        tx = {
            "to": acct.address,
            "value": 0,
            "data": "0x" + hash_hex,
            "gas": gas_limit,
            "gasPrice": gas_price,
            "nonce": w3.eth.get_transaction_count(acct.address),
            "chainId": w3.eth.chain_id,
        }
        signed = acct.sign_transaction(tx)
        raw = getattr(signed, "raw_transaction", None) or signed.rawTransaction
        tx_hash = w3.eth.send_raw_transaction(raw).hex()
        if not tx_hash.startswith("0x"):
            tx_hash = "0x" + tx_hash
        return {"tx_hash": tx_hash, "chain_id": tx["chainId"]}, ""
    except Exception as e:
        return None, "blockchain error: " + str(e)[:140]


def read_chain_hash(tx_hash: str):
    rpc = os.getenv("RPC_URL")
    if not rpc:
        return None
    try:
        from web3 import Web3
        w3 = Web3(Web3.HTTPProvider(rpc, request_kwargs={"timeout": 15}))
        data = w3.eth.get_transaction(tx_hash)["input"]
        h = data.hex() if hasattr(data, "hex") else str(data)
        return h[2:] if h.startswith("0x") else h
    except Exception:
        return None


def explorer_for(network, tx_hash):
    if tx_hash and str(network) == "11155111":
        return SEPOLIA_EXPLORER + tx_hash
    return None


@app.post("/anchor")
def anchor():
    row = db.execute("SELECT id, hash FROM ledger ORDER BY id DESC LIMIT 1").fetchone()
    if not row:
        return {"ok": False, "reason": "the log is empty, nothing to anchor"}
    ledger_id, h = row
    chain, why = try_anchor_on_chain(h)
    if chain:
        mode, tx_hash, network, note = "chain", chain["tx_hash"], str(chain["chain_id"]), ""
    else:
        mode, tx_hash, network, note = "local", None, None, why
    db.execute(
        "INSERT INTO anchors (ts, ledger_id, hash, mode, tx_hash, network, note) VALUES (?,?,?,?,?,?,?)",
        (time.time(), ledger_id, h, mode, tx_hash, network, note))
    db.commit()
    log({"event": "anchor", "ledger_id": ledger_id, "mode": mode, "tx_hash": tx_hash})
    return {"ok": True, "mode": mode, "ledger_id": ledger_id, "hash": h,
            "tx_hash": tx_hash, "explorer_url": explorer_for(network, tx_hash), "note": note}


@app.get("/anchors")
def list_anchors():
    rows = db.execute(
        "SELECT id, ts, ledger_id, hash, mode, tx_hash, network, note FROM anchors ORDER BY id DESC").fetchall()
    return [{"id": r[0], "ts": r[1], "ledger_id": r[2], "hash": r[3], "mode": r[4],
             "tx_hash": r[5], "explorer_url": explorer_for(r[6], r[5]), "note": r[7] or ""}
            for r in rows]


@app.get("/anchors/check")
def check_anchors():
    rows = db.execute(
        "SELECT id, ledger_id, hash, mode, tx_hash FROM anchors ORDER BY id").fetchall()
    results = []
    all_ok = True
    for aid, ledger_id, stored_hash, mode, tx_hash in rows:
        anchored = stored_hash
        source = "local database"
        if mode == "chain" and tx_hash:
            onchain = read_chain_hash(tx_hash)
            if onchain:
                anchored = onchain
                source = "blockchain"
            else:
                source = "local database (could not read the blockchain)"
        current = db.execute("SELECT hash FROM ledger WHERE id=?", (ledger_id,)).fetchone()
        if not current:
            status = "MISSING"
        elif current[0] == anchored:
            status = "match"
        else:
            status = "MISMATCH"
        if status != "match":
            all_ok = False
        results.append({"id": aid, "ledger_id": ledger_id, "mode": mode,
                        "status": status, "compared_with": source})
    return {"ok": all_ok, "count": len(results), "results": results}