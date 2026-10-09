from eth_account import Account

a = Account.create()
print("Address:", a.address)
print("Private key:", a.key.hex())