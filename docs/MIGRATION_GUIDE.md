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

Blank CSV templates for every type are in the import-templates folder beside this guide. The signed-in screen also offers Excel
templates with instructions. Column names are assumptions until checked against real exports.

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
Each row that equals that month's demand exactly becomes a salary recovery voucher awaiting a second officer. Balances change only when the voucher is posted. Other rows are rejected with the reason.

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
Each row becomes a payment voucher for an approved claim, awaiting a second officer. The amount must equal the sanctioned amount. Payment Mode is Bank transfer, Cheque or Cash.

Columns: Society Number*, Claim Reference*, Payment Date*, Amount Paid*, Payment Reference*, Payment Mode

### Historical account transactions
Loads earlier transactions as read-only history. Current balances are not changed. A second officer executes it.

Columns: Society Number*, Account*, Transaction Date*, Amount*, Transaction Reference*

### Repayment schedules
Loads the Society's repayment schedule for a loan. Every row must be valid, instalments must run in order and principal must total the sanctioned amount.

Columns: Society Number*, Loan Reference*, Instalment Number*, Due Date*, Principal Due*, Interest Due*

### Accounting opening balances
The whole file becomes one opening journal awaiting a second officer. Every row must be valid and debits must equal credits.

Columns: Account Code*, Debit, Credit

### Member photographs and document references
Records which files each member should have. Attach each file afterwards on this page. A second officer executes it.

Columns: Society Number*, File Name*, Document Type*

\* required. Bank statements are imported under Reconciliation, not here.

## Exceptions report
Reports → failed import rows downloads every rejected row with its reason.
