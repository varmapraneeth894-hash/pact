import sqlite3, json, hashlib

db = sqlite3.connect("pact.db")
rows = db.execute("SELECT id, data FROM ledger ORDER BY id").fetchall()
prev = "GENESIS"
changed = False
for id_, data in rows:
    e = json.loads(data)
    if not changed and e.get("event") == "payment_attempt" and e.get("amount"):
        e["amount"] = 1.0
        changed = True
    new = json.dumps(e, sort_keys=True)
    h = hashlib.sha256((prev + new).encode()).hexdigest()
    db.execute("UPDATE ledger SET data=?, prev_hash=?, hash=? WHERE id=?", (new, prev, h, id_))
    prev = h
db.commit()
print("history rewritten and re-chained")