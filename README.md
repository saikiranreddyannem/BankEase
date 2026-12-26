# BankEase

A full-stack banking simulator for learning Java transactions, relational data modeling and React. All balances are virtual INR. Use fictional customer information and unique demo passwords.

![BankEase dashboard with sample transactions](docs/dashboard.png)

## What you can try

1. Register a fictional customer. Registration creates a savings account with ₹0.00.
2. Deposit ₹1,000 and open a current account. Copy its 12-digit account number.
3. Switch back to savings, transfer ₹250 to the current account and inspect both statements. Look for the same reference on a debit and a credit.
4. Search transactions by reference, date, type or account. Export the matching statement to CSV.
5. Sign in as an administrator, freeze the current account and inspect the admin log. Try sending another transfer to that account.

## Design

React, JavaScript, Tailwind CSS, React Router, Axios and Recharts run in the browser. Spring Boot 3.5 runs a Java 21 REST API with Spring Security, JPA and JDBC. Flyway initializes the MySQL schema. A session cookie identifies the signed-in user. React fetches a CSRF token before each write.

```mermaid
flowchart LR
  UI[React] -->|JSON and session| Security[Spring Security]
  Security --> Controller[REST controllers]
  Controller --> Bank[BankService]
  Bank -->|Row locks and version checks| JPA[Accounts repository]
  Bank -->|Ledger and audit records| JDBC[JdbcTemplate]
  JPA --> DB[(MySQL InnoDB)]
  JDBC --> DB
```

[Study guide and database relationships](docs/STUDY.md) · [Original SQL exercises](database) · [Flyway migrations](backend/src/main/resources/db/migration)

## Local Windows setup

Requirements: JDK 21 or 25 with JAVA_HOME, MySQL Server 8.0.16+ with its bin directory on PATH, Node 22.12+ or 24, npm and PowerShell. The scripts use a separate MySQL data directory on port 3319. Leave that port free on first start. Do not manually run the SQL exercises in the application database.

From the repository root in PowerShell:

```powershell
.\Start-Database.ps1
.\backend\mvnw.cmd -f backend\pom.xml clean package
.\Start-App.ps1
```

In a second terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Visit [BankEase](http://127.0.0.1:5186). The development server proxies /api to port 8091. [Swagger UI](http://127.0.0.1:8091/swagger-ui/index.html) lists controller routes. Spring Security handles the form-encoded POST /api/login and POST /api/logout separately.

For a prefilled sample customer, run `node tests/demo.mjs` once from the repository root with the API running. The demo signs in with `demo@bankease.test`. Its randomly generated password is stored in `.local/demo-password`. For the administrator, use `admin@bankease.test` and the value in `.local/admin-password`. These files contain initial passwords only. Keep the entire .local directory private. Never commit, copy or publish its contents.

To stop the development servers use Ctrl+C in each terminal, then run `.\Stop-Database.ps1` from the root. Future launches can reuse the existing JAR and installed packages. Rebuild the JAR after editing Java. The Maven wrapper downloads Maven on first use.

## Docker Compose alternative

Copy .env.example to .env and set separate random DB_PASSWORD and ADMIN_PASSWORD values of at least 16 characters. Run `docker compose up --build`, open [the combined app](http://127.0.0.1:8088), then use `docker compose down` to stop it. Data persists in the bankdata volume. This setup uses its own database. The admin password bootstraps the first admin only. Register your own fictional customer in this mode.

## Verification

- `./backend/mvnw -f backend/pom.xml test` runs JUnit and Mockito tests. On Windows use the .cmd wrapper.
- `node tests/banking.mjs` exercises the running local API and MySQL on 8091. Tests use generated customers and verify retries, competing withdrawals, ownership, frozen accounts, authorization and ledger pairing.
- From frontend, run `npm run build` and `node tests/browser.mjs` with Google Chrome, Vite and the API running. The browser test uses the local bootstrap admin and saves screenshots in .local.
- Integration and browser tests add fictional records. Use only a dedicated test instance. The GitHub Actions workflow starts a disposable MySQL database.

## Scope

A learning project built with AI assistance. There is no payment network, identity verification or real settlement. Cash deposits and withdrawals are simulated sources and sinks. Internal transfers have paired ledger entries. Only committed operations are recorded. History is paginated in the browser, and the demo loads complete account histories. The local app lacks production controls such as MFA, login throttling and external audit retention. Keep it on localhost.
