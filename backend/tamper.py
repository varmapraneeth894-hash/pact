import sqlite3
d = sqlite3.connect("pact.db")
d.execute("UPDATE ledger SET data = replace(data, '\"amount\": 100.0', '\"amount\": 1.0') WHERE data LIKE '%\"amount\": 100.0%'")
d.commit()
print("log has been tampered")