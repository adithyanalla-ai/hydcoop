"""Races the money-moving database functions against each other. Run by scripts/test-concurrency.sh."""
import json, subprocess, sys, time

PSQL = sys.argv[1].split()
ACC, M, M2 = "00000000-0000-0000-0000-0000000000f9", "00000000-0000-0000-0000-0000000000c2", "00000000-0000-0000-0000-0000000000d2"
results = []

def sql(q):
    p = subprocess.run(PSQL + ["-At", "-c", q], capture_output=True, text=True)
    if p.returncode: raise RuntimeError(p.stderr.strip())
    return p.stdout.strip()

def script(user, call, hold=1.0):
    return f"begin; select set_config('request.jwt.claim.sub','{user}',true); set local role authenticated; {call}; select pg_sleep({hold}); commit;"

def race(*calls):
    """Starts each call while the earlier ones are still uncommitted. Returns (succeeded, output) per call."""
    procs = []
    for user, call in calls:
        procs.append(subprocess.Popen(PSQL + ["-At", "-c", script(user, call)], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True))
        time.sleep(0.3)
    out = []
    for p in procs:
        o, e = p.communicate(timeout=60)
        out.append((p.returncode == 0, o + e))
    return out

def as_user(user, call):
    lines = sql(script(user, call, 0)).splitlines()
    return lines[1]

def check(name, ok, detail=""):
    results.append(ok)
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else "  " + detail[:400]))

def q(v): return "'" + json.dumps(v).replace("'", "''") + "'"

sql(f"""insert into auth.users(id) values ('{M2}'); insert into user_profiles(id, display_name) values ('{M2}','Manager two');
insert into user_roles(user_id, role) values ('{M2}','manager');
insert into members(id, society_no, full_name, date_of_birth, mobile, status) values ('10000000-0000-0000-0000-0000000000cc','T-CONC','Concurrency','1980-01-01','9111111111','Active');
insert into financial_accounts(member_id, account_type, opening_paise) values ('10000000-0000-0000-0000-0000000000cc','thrift',1000);""")
balance = "select app.account_balance(id) from financial_accounts where member_id='10000000-0000-0000-0000-0000000000cc' and account_type='thrift'"

def doc(ref, key, amount, kind="adjustment"):
    return {"kind": kind, "date": "2026-01-05", "narration": "Concurrency test", "sourceRef": ref, "key": key, "lines": [{"societyNo": "T-CONC", "component": "thrift", "amount": amount}]}

def prepare(d): return f"select public.voucher_prepare({q(d)})"
live = lambda ref: int(sql(f"select count(*) from vouchers where source_ref='{ref}' and status<>'Rejected'"))

r = race((ACC, prepare(doc("RACE-KEY", "key-race-same-1", 100))), (ACC, prepare(doc("RACE-KEY", "key-race-same-1", 100))))
check("the same request sent twice at once creates one voucher", live("RACE-KEY") == 1, str(r))
r = race((ACC, prepare(doc("RACE-REF", "key-race-ref-01", 100))), (ACC, prepare(doc("RACE-REF", "key-race-ref-02", 100))))
check("one source reference cannot be taken twice at once", live("RACE-REF") == 1, str(r))

def voucher(ref, key, amount, kind="adjustment"):
    return json.loads(as_user(ACC, prepare(doc(ref, key, amount, kind))))["id"]
def decide(i): return f"select public.voucher_decide('{i}', true)"

v = voucher("RACE-APPROVE", "key-race-appr-1", 100)
before = int(sql(balance))
r = race((M, decide(v)), (M2, decide(v)))
check("two officers approving one voucher post it once", sum(ok for ok, _ in r) == 1 and int(sql(balance)) == before + 100, str(r))

have = int(sql(balance))
a, b = voucher("RACE-OVER-1", "key-race-over-1", -have), voucher("RACE-OVER-2", "key-race-over-2", -have)
r = race((M, decide(a)), (M2, decide(b)))
check("two approvals cannot together overdraw an account", int(sql(balance)) >= 0, f"balance {sql(balance)} {r}")

# One approved claim paid twice at once.
sql(f"""insert into benefit_claims(reference, kind, member_id, details, sanctioned_paise, status, submitted_by)
values ('CLM-RACE','welfare','10000000-0000-0000-0000-0000000000cc','Concurrency claim',5000,'Approved','{M}')""")
cid = sql("select id from benefit_claims where reference='CLM-RACE'")
pay = lambda ref, key: f"select public.claim_pay('{cid}', date '2026-01-05', 'Cheque', '{ref}', '{key}')"
r = race((ACC, pay("CHQ-R1", "key-race-claim-1")), (ACC, pay("CHQ-R2", "key-race-claim-2")))
check("one claim cannot be given two live payments", int(sql(f"select count(*) from vouchers where claim_id='{cid}' and status<>'Rejected'")) == 1, str(r))

sql(f"""insert into loan_applications(reference, member_id, scheme_id, amount_paise, months, purpose, stage)
select 'LA-RACE', '10000000-0000-0000-0000-0000000000cc', id, 200000, 12, 'Concurrency', 'Approved' from loan_schemes order by surety_count limit 1""")
app = sql("select id from loan_applications where reference='LA-RACE'")
sql(f"""insert into loan_application_history(application_id, member_id, stage, actor, actor_name, at)
select id, member_id, 'Approved', '{M}', 'Manager', '2026-01-01' from loan_applications where id='{app}'""")
dis = lambda ref, key: f"select public.disbursement_prepare('{app}', date '2026-01-05', 'Cheque', '{ref}', '{key}')"
r = race((ACC, dis("UTR-R1", "key-race-disb-1")), (ACC, dis("UTR-R2", "key-race-disb-2")))
n = int(sql(f"select count(*) from vouchers where application_id='{app}' and status<>'Rejected'"))
check("one loan cannot be given two live disbursements", n == 1, f"{n} {r}")

# Bank matching: two sessions each take the whole of one line.
bank = sql("select coalesce((select id::text from society_bank_accounts where status='Approved' order by name limit 1), '')")
as_user(ACC, f"""select public.bank_import_for('{bank}', 'Race statement', repeat('b',64), '[{{"date":"2026-01-05","reference":"RACE-BANK","amount":100}}]')""")
line = sql("select id from bank_lines where reference='RACE-BANK'")
ref = sql("select reference from vouchers where source_ref='RACE-APPROVE'")
match = f"select public.bank_match('{line}', '{ref}')"
r = race((ACC, match), (ACC, match))
total = int(sql(f"select coalesce(sum(amount_paise),0) from bank_matches where line_id='{line}'"))
check("one bank line cannot be matched beyond its amount", total <= 100, f"{total} {r}")

# A failing line leaves nothing behind.
n = int(sql("select count(*) from vouchers"))
bad = doc("RACE-ATOM", "key-race-atom-1", 100); bad["lines"].append({"societyNo": "NOBODY", "component": "thrift", "amount": 1})
as_user(ACC, prepare(bad))
check("a batch with one bad line writes nothing", int(sql("select count(*) from vouchers")) == n)

print(f"{sum(results)} passed, {len(results) - sum(results)} failed")
sys.exit(0 if all(results) else 1)
