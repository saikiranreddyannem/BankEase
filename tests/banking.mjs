import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
const base = "http://127.0.0.1:8091/api";
function client() {
  let cookie = "",
    token = "";
  async function send(path, body, method = body ? "POST" : "GET", csrf = true) {
    const response = await fetch(base + path, {
      method,
      headers: {
        cookie,
        ...(csrf ? { "X-CSRF-TOKEN": token } : {}),
        "content-type":
          body instanceof URLSearchParams
            ? "application/x-www-form-urlencoded"
            : "application/json",
      },
      body: body instanceof URLSearchParams ? body : JSON.stringify(body),
    });
    const session = response.headers.get("set-cookie");
    if (session) cookie = session.split(";")[0];
    const raw = await response.text();
    const data = raw ? JSON.parse(raw) : null;
    return { status: response.status, data };
  }
  async function api(path, body, method) {
    const result = await send(path, body, method);
    assert(
      result.status >= 200 && result.status < 300,
      path + " " + JSON.stringify(result),
    );
    return result.data;
  }
  async function login(email, password) {
    token = (await api("/csrf")).token;
    await api("/login", new URLSearchParams({ email, password }));
    token = (await api("/csrf")).token;
  }
  async function create() {
    const email = randomUUID() + "@example.test",
      password = randomUUID();
    token = (await api("/csrf")).token;
    await api("/register", {
      email,
      password,
      dob: "2001-03-10",
      profile: {
        first_name: "Test",
        last_name: "Customer",
        phone_number: String(Math.floor(Math.random() * 1e12) + 1000000000000),
        address: "Demo",
        city: "Test",
        state: "Test",
        postal_code: "500001",
      },
    });
    await login(email, password);
    return (await api("/accounts"))[0];
  }
  return { send, api, login, create };
}
const a = client(),
  b = client();
assert.equal((await a.send("/accounts")).status, 401);
const first = await a.create(),
  second = await b.create();
const balance = async (c) => (await c.api("/accounts"))[0].balance;
function operation(kind, amount) {
  return { kind, amount, requestKey: randomUUID(), accountId: first.accountId };
}
assert.equal(
  (await a.send("/accounts", { type: "CURRENT" }, "POST", false)).status,
  403,
);
assert.equal((await a.send("/admin/overview")).status, 403);
assert.equal(
  (await b.send("/accounts/" + first.accountId + "/entries")).status,
  400,
);
assert.equal(
  (await b.send("/payments", operation("DEPOSIT", "99"))).status,
  400,
);
for (const v of ["0", "-1", "0.001"])
  assert.equal(
    (await a.send("/payments", operation("DEPOSIT", v))).status,
    400,
  );
const deposit = operation("DEPOSIT", "1000.00");
const [r, s] = await Promise.all([
  a.api("/payments", deposit),
  a.api("/payments", deposit),
]);
assert.equal(r.reference, s.reference);
assert.equal(await balance(a), "1000.00");
assert.equal(
  (await a.send("/payments", { ...deposit, amount: "10" })).status,
  400,
);
const attempts = await Promise.all(
  ["700", "700"].map((amount) =>
    a.send("/payments", operation("WITHDRAWAL", amount)),
  ),
);
assert.deepEqual(attempts.map((x) => x.status).sort(), [200, 400]);
assert.equal(await balance(a), "300.00");
const transfer = {
  ...operation("TRANSFER", "125.55"),
  recipient: second.accountNumber,
};
const receipt = await a.api("/payments", transfer);
assert.equal(await balance(a), "174.45");
assert.equal(await balance(b), "125.55");
for (const [c, account, direction] of [
  [a, first, "DEBIT"],
  [b, second, "CREDIT"],
]) {
  const entries = await c.api("/accounts/" + account.accountId + "/entries");
  assert.equal(entries[0].direction, direction);
  assert.equal(entries[0].reference, receipt.reference);
}
const admin = client();
await admin.login(
  "admin@bankease.test",
  process.env.ADMIN_PASSWORD ||
    fs.readFileSync(".local/admin-password", "utf8").trim(),
);
const path = "/admin/accounts/" + second.accountId;
await admin.api(path, { status: "FROZEN" }, "PATCH");
assert.equal(
  (await a.send("/payments", { ...transfer, requestKey: randomUUID() })).status,
  400,
);
assert.equal(await balance(a), "174.45");
assert.equal(await balance(b), "125.55");
assert(
  (await admin.api("/admin/overview")).audit.some(
    (e) => e.account_number === second.accountNumber,
  ),
);
await admin.api(path, { status: "ACTIVE" }, "PATCH");
assert.equal(
  (await admin.send(path, { status: "CLOSED" }, "PATCH")).status,
  400,
);
console.log(
  "PASS: session and CSRF, roles, ownership, precision, duplicate retries, concurrent withdrawals, ledger pairing, freeze, audit, closure rules",
);
