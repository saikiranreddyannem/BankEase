# Learn BankEase by following one transfer

Start with a ₹250 transfer between two accounts, then trace it through these files.

| Order | File | Question to answer |
|---|---|---|
| 1 | frontend/src/Customer.jsx | How do the review screen and request key prevent accidental retries? |
| 2 | frontend/src/api.js | How does a write carry the CSRF token? |
| 3 | backend/src/main/java/com/bankease/SecurityConfig.java | Who can invoke the endpoint? |
| 4 | BankController.java | How does the controller get the identity and validate the request? |
| 5 | BankService.java | Why lock both rows in the same order? |
| 6 | Account.java and Accounts.java | How does Hibernate persist the new balance and version? |
| 7 | tests/banking.mjs | What happens when two withdrawals race? |

## Database model

```mermaid
erDiagram
    USERS ||--o| CUSTOMERS : has
    CUSTOMERS ||--o{ ACCOUNTS : owns
    USERS ||--o{ TRANSFERS : initiates
    ACCOUNTS o|--o{ TRANSFERS : source
    ACCOUNTS o|--o{ TRANSFERS : destination
    TRANSFERS ||--|{ LEDGER_ENTRIES : posts
    ACCOUNTS ||--o{ LEDGER_ENTRIES : records
    USERS ||--o{ AUDIT_LOGS : acts
    ACCOUNTS ||--o{ AUDIT_LOGS : changes
```

The original three SQL worksheets are preserved. Flyway V1 extracts their table definitions. V2 adds the rest of the schema. Never edit an applied migration. Add a new numbered migration when changing a table.

## Trace the transaction

The server accepts an account ID, a decimal amount string, a kind, a client-generated UUID and, for transfers, a recipient account number. It resolves the user from the session, then acquires write locks in increasing account ID order. It checks source ownership before returning any duplicate receipt. A unique key on requested_by and request_key provides a second line of defense. Reusing a key with different amounts or accounts is rejected.

The service checks the status and balance, records one reference, then writes the debit and credit. JPA flushes changes to managed accounts at commit. The JDBC and JPA work participate in one Spring transaction. An unchecked failure rolls the transaction back. A new confirmation creates a new key, so after a network failure check history before starting a new payment.

## Read-only exercises

Connect MySQL Workbench to 127.0.0.1 on port 3319 as bankease. The password is in .local/db-password. Select bankease_db.

```sql
SELECT a.account_number, a.balance,
       COALESCE(SUM(CASE WHEN l.direction = 'CREDIT' THEN l.amount ELSE -l.amount END),0) AS ledger_balance
FROM accounts a LEFT JOIN ledger_entries l USING (account_id)
GROUP BY a.account_id, a.account_number, a.balance
HAVING a.balance <> ledger_balance;
```

An empty result means every account balance matches its recorded history.

```sql
SELECT t.reference, COUNT(l.entry_id) AS entries,
       SUM(CASE WHEN l.direction = 'CREDIT' THEN l.amount ELSE -l.amount END) AS net
FROM transfers t LEFT JOIN ledger_entries l USING (transfer_id)
WHERE t.kind = 'TRANSFER'
GROUP BY t.transfer_id, t.reference
HAVING entries <> 2 OR net <> 0;
```

An empty result means every internal transfer has two entries with a net value of zero.

## First changes to try

1. Add a date range to the transaction filter and check that CSV export follows the same filter.
2. Write a unit test for freezing an account with a nonzero balance.
3. Add a daily withdrawal limit. Decide the timezone and test two concurrent withdrawals near that limit.
