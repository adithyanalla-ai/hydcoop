# Migration and import guide

No Smart CBS export format has been assumed or confirmed. Obtain one real export of each kind, with the meaning
of every column, before any real load. Test with fictional or redacted files on a separate project.

## Steps for every file
1. **Data Imports** → download the template, or use the export as it is.
2. Upload, then match each field to a column.
3. **Validate and preview**: nothing is loaded. Read the row errors, correct the source and upload again.
4. A second officer checks the totals against the source report and chooses **Execute import**.
5. Compare balances with the source and settle every item under Reconciliation.

Each upload has its own batch record. An executed batch cannot run again. Load in the order listed: members first,
then service details, nominees, balances, loans, sureties and demands.

## Import types

### Member master data
Inserts new members. A society number that already exists is rejected, never overwritten.

Columns: Society Number*, Member Name*, Date of Birth*, Mobile Number*, Employee Code, General Number, Rank, Unit, Admission Date

### Member service information
Updates existing members. Only filled cells change; the previous value is kept in the audit history.

Columns: Society Number*, Employee Code, General Number, Rank, Unit, Posting, Police Joining Date, Retirement Date, Service Status

### Nominee details
Inserts a first nomination. All rows for a member must total 100%. A member who already has one is rejected.

Columns: Society Number*, Nominee Name*, Relationship*, Date of Birth*, Share Percent*, Guardian

### Share balances
Sets the balance to the source figure by posting an adjustment entry for any difference.

Columns: Society Number*, Share Balance*

### Thrift balances
Sets the balance to the source figure by posting an adjustment entry for any difference.

Columns: Society Number*, Thrift Balance*

### Voluntary thrift balances
Sets the balance to the source figure by posting an adjustment entry for any difference.

Columns: Society Number*, Voluntary Thrift Balance*

### MBF balances
Sets the balance to the source figure by posting an adjustment entry for any difference.

Columns: Society Number*, MBF Balance*

### Loan accounts
Inserts a new loan reference, or updates outstanding principal and instalments paid for an existing one.

Columns: Society Number*, Loan Reference*, Loan Scheme*, Sanction Date*, Sanctioned Amount*, Loan Outstanding*, Rate Basis Points*, Tenure Months*, Instalments Paid*, EMI

### Loan repayments
Inserts repayment history. A reference already imported is rejected. Outstanding balances are not changed.

Columns: Society Number*, Loan Reference*, Repayment Date*, Principal Paid*, Interest Paid*, Repayment Reference*

### Monthly demands
Inserts a month's demand. A demand that already exists for the month is rejected.

Columns: Society Number*, Month*, Share, Thrift, Voluntary, MBF, Loan Principal, Loan Interest, Other

### Recovery records
Checking only. Recoveries are posted under Posting and approvals, so balances and receipts change together.

Columns: Society Number*, Month*, Recovery Date*, Amount Recovered*, Recovery Reference*

### Surety information
Links a surety to a loan. An existing link is left as it is.

Columns: Society Number*, Loan Reference*, Start Date*

### Chart of accounts
Adds new ledger accounts. An existing code is rejected, never overwritten. Test unless the Test Account column says no.

Columns: Account Code*, Account Name*, Account Type*, Cash Or Bank, Test Account

### Welfare and retirement applications
Records applications as Submitted. Each is then verified, approved and paid in the usual way.

Columns: Society Number*, Claim Type*, Details*, Amount Requested

### Welfare disbursements and retirement settlements
Checking only. The file is validated and reported; nothing is loaded. Payments are made under Claims and settlements.

Columns: Society Number*, Claim Reference*, Payment Date*, Amount Paid*, Payment Reference*

### Historical account transactions
Checking only. The file is validated and reported; nothing is loaded. Loading past transactions needs a Society decision on balances.

Columns: Society Number*, Account*, Transaction Date*, Amount*, Transaction Reference*

### Repayment schedules
Checking only. The file is validated and reported; nothing is loaded. The system calculates schedules from the loan terms.

Columns: Society Number*, Loan Reference*, Instalment Number*, Due Date*, Principal Due*, Interest Due*

### Accounting opening balances
Checking only. The file is validated and reported; nothing is loaded. Debits and credits are compared. Opening entries are posted under Accounting.

Columns: Account Code*, Debit, Credit

### Member photographs and document references
Checking only. The file is validated and reported; nothing is loaded. Upload the files themselves under Document Digitisation.

Columns: Society Number*, File Name*, Document Type*

\* required. Bank statements are imported under Reconciliation, not here.

## Exceptions report
Reports → failed import rows downloads every rejected row with its reason.
