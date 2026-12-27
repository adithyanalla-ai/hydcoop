"""Loads a large fictional dataset into a throwaway cluster, times the heavy functions, then drills a restore."""
import json, subprocess, sys, time, os

HOST, PORT, WORK = sys.argv[1], sys.argv[2], sys.argv[3]
MEMBERS, MONTHS = 10000, 36
ACC, M, A = "00000000-0000-0000-0000-0000000000f9", "00000000-0000-0000-0000-0000000000c2", "00000000-0000-0000-0000-00000000000a"
def psql(db="postgres"): return ["psql", "-h", HOST, "-p", PORT, "-U", "postgres", "-d", db, "-v", "ON_ERROR_STOP=1", "-At", "-q"]
def sql(q, db="postgres"):
    p = subprocess.run(psql(db), input=q, capture_output=True, text=True)
    if p.returncode: raise RuntimeError(p.stderr.strip()[:600])
    return p.stdout.strip()

t0 = time.time()
sql(f"""insert into members(id, society_no, full_name, date_of_birth, mobile, status)
select md5('p'||i)::uuid, 'PERF-'||lpad(i::text,6,'0'), 'Fictional Member '||i, '1980-01-01', (8000000000+i)::text, 'Active' from generate_series(1,{MEMBERS}) i;
insert into member_service_details(member_id, employee_id, rank, unit) select md5('p'||i)::uuid, 'PEMP-'||i, 'Rank '||(i%8), 'Unit '||(i%20) from generate_series(1,{MEMBERS}) i;
insert into financial_accounts(id, member_id, account_type) select md5('a'||i||t)::uuid, md5('p'||i)::uuid, t from generate_series(1,{MEMBERS}) i, unnest(array['share','thrift']) t;
insert into ledger_entries(account_id, member_id, entry_date, kind, amount_paise, narration)
select md5('a'||i||t)::uuid, md5('p'||i)::uuid, date '2024-01-05' + (k||' month')::interval, 'contribution', 50000, 'Monthly' from generate_series(1,{MEMBERS}) i, unnest(array['share','thrift']) t, generate_series(0,{MONTHS-1}) k;
analyze;""")
counts = sql("select (select count(*) from members)||' members, '||(select count(*) from ledger_entries)||' ledger entries'")
print(f"Dataset: {counts} (loaded in {time.time()-t0:.0f}s)")

def timed(name, user, call, runs=5):
    ms = []
    for _ in range(runs):
        out = sql(f"""begin; select set_config('request.jwt.claim.sub','{user}',true); set local role authenticated;
\\timing on
{call};
\\timing off
rollback;""")
        ms.append(float([l for l in out.splitlines() if l.startswith("Time:")][0].split()[1]))
    ms.sort()
    print(f"{name:<52} median {ms[len(ms)//2]:8.0f} ms   worst {ms[-1]:8.0f} ms")

size = lambda f: f"select length(({f})::text)"
timed("Member directory, first page", M, size("public.admin_members()"))
timed("Member directory, search by name", M, size("public.admin_members('Member 4321')"))
timed("Management dashboard", M, size("public.admin_dashboard(date '2026-01-01', date '2026-12-27')"))
timed("Trial balance", M, size("public.books_report('trial_balance')"))
timed("One member's statement", A, size("public.member_history()"))
sql(f"insert into member_account_links(member_id, user_id) select md5('p1')::uuid, '{A}' where false")
timed("Officer viewing one member's statement", M, size("public.member_history(md5('p1')::uuid)"))

lines = json.dumps([{"societyNo": f"PERF-{i:06d}", "component": "thrift", "amount": 1000} for i in range(1, 5001)])
doc = lambda key: json.dumps({"kind": "contribution", "date": "2026-12-05", "narration": "Batch of 5000", "sourceRef": key, "key": key, "lines": json.loads(lines)})
timed("Check a 5,000-line batch (writes nothing)", ACC, size(f"public.voucher_prepare('{doc('perf-batch-check')}', true)"), 3)
t = time.time()
r = sql(f"begin; select set_config('request.jwt.claim.sub','{ACC}',true); set local role authenticated; select public.voucher_prepare('{doc('perf-batch-0001')}')->>'id'; commit;").splitlines()[-1]
sql(f"begin; select set_config('request.jwt.claim.sub','{ACC}',true); set local role authenticated; select public.voucher_set_bank('{r}', 'cash'); commit;")
print(f"{'Save a 5,000-line batch':<52} {1000*(time.time()-t):8.0f} ms")
t = time.time()
sql(f"begin; select set_config('request.jwt.claim.sub','{M}',true); set local role authenticated; select public.voucher_decide('{r}', true); commit;")
print(f"{'Approve and post a 5,000-line batch':<52} {1000*(time.time()-t):8.0f} ms")

# ---------- Backup and restoration drill ----------
CHECK = """select jsonb_build_object(
 'members', (select count(*) from members),
 'ledger entries', (select count(*) from ledger_entries), 'ledger total paise', (select sum(amount_paise) from ledger_entries),
 'vouchers', (select count(*) from vouchers), 'voucher lines total', (select sum(amount_paise) from voucher_lines),
 'journal debit', (select coalesce(sum(debit_paise),0) from journal_lines), 'journal credit', (select coalesce(sum(credit_paise),0) from journal_lines),
 'loan principal outstanding', (select coalesce(sum(outstanding_principal_paise),0) from loan_accounts),
 'audit entries', (select count(*) from audit_logs),
 'policies', (select count(*) from pg_policies), 'functions', (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','app')))"""
before = json.loads(sql(CHECK))
dump = os.path.join(WORK, "backup.dump")
t = time.time(); subprocess.run(["pg_dump", "-h", HOST, "-p", PORT, "-U", "postgres", "-Fc", "-f", dump, "postgres"], check=True); took = time.time() - t
sql("create database restored")
t = time.time(); subprocess.run(["pg_restore", "-h", HOST, "-p", PORT, "-U", "postgres", "--exit-on-error", "-d", "restored", dump], check=True)
print(f"\nBackup {os.path.getsize(dump)/1e6:.1f} MB in {took:.1f}s; restored into a separate database in {time.time()-t:.1f}s")
after = json.loads(sql(CHECK, "restored"))
for k in before: print(f"  {k:<28} {before[k]!s:>16} {after[k]!s:>16}  {'match' if before[k]==after[k] else 'DIFFERENT'}")
sys.exit(0 if before == after else 1)
