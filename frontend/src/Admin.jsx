import { useState, useEffect } from "react";
import { request, money, date } from "./api";
import { Modal } from "./Customer";
export default function Admin() {
  const [data, set] = useState(null),
    [tab, select] = useState("customers"),
    [query, search] = useState(""),
    [error, notify] = useState(""),
    [change, show] = useState(null),
    [busy, spin] = useState(false);
  async function refresh() {
    try {
      set(await request("/admin/overview"));
      notify("");
    } catch (e) {
      notify(e.message);
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  async function save() {
    spin(true);
    try {
      await request(
        "/admin/accounts/" + change.id,
        { status: change.status },
        "patch",
      );
      await refresh();
    } catch (e) {
      notify(e.message);
    } finally {
      spin(false);
      show(null);
    }
  }
  const rows =
    data?.[tab].filter((r) =>
      Object.values(r).join(" ").toLowerCase().includes(query.toLowerCase()),
    ) || [];
  return (
    <>
      <div className="row">
        <h2>Bank overview</h2>
        <button className="secondary" onClick={refresh}>
          Refresh
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          <div className="metrics">
            {[
              [
                "Customers",
                new Set(data.customers.map((a) => a.customer_id)).size,
              ],
              ["Accounts", data.customers.length],
              [
                "Frozen",
                data.customers.filter((a) => a.account_status === "FROZEN")
                  .length,
              ],
              ["Operations", data.payments.length],
            ].map(([k, n]) => (
              <div className="panel" key={k}>
                {k}
                <h2>{n}</h2>
              </div>
            ))}
          </div>
          <div className="panel">
            <div className="row">
              {Object.entries({
                customers: "Accounts",
                payments: "Transactions",
                audit: "Admin log",
              }).map(([key, label]) => (
                <button
                  key={key}
                  className={tab === key ? "secondary" : "text"}
                  aria-pressed={key === tab}
                  onClick={() => {
                    select(key);
                    search("");
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <input
              type="search"
              aria-label="Search records"
              placeholder="Search records"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {!rows.length && <p className="empty">No records found.</p>}
            {rows.map((r) =>
              tab === "customers" ? (
                <div className="record" key={r.account_id}>
                  <div>
                    <b>{r.name}</b>
                    <small>{r.email}</small>
                  </div>
                  <div>
                    {r.account_number}
                    <small>{r.account_type}</small>
                  </div>
                  <b>{money(r.balance)}</b>
                  <select
                    aria-label={"Status for " + r.account_number}
                    value={r.account_status}
                    disabled={r.account_status === "CLOSED"}
                    onChange={(e) =>
                      show({
                        id: r.account_id,
                        status: e.target.value,
                        number: r.account_number,
                      })
                    }
                  >
                    {["ACTIVE", "FROZEN", "INACTIVE", "CLOSED"].map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </div>
              ) : tab === "payments" ? (
                <div key={r.reference} className="record">
                  <div>
                    {r.kind}
                    <small>{date(r.created_at)}</small>
                  </div>
                  <div>
                    {r.sender || "Virtual cash"} →{" "}
                    {r.recipient || "Virtual cash"}
                  </div>
                  <b>{money(r.amount)}</b>
                  <small>{r.reference}</small>
                </div>
              ) : (
                <div key={r.audit_id} className="record">
                  <span>{r.email}</span>
                  <b>{r.account_number}</b>
                  {r.previous_status} → {r.new_status}
                  <small>{date(r.created_at)}</small>
                </div>
              ),
            )}
          </div>
        </>
      )}
      {change && (
        <Modal title="Update account" close={() => !busy && show(null)}>
          <p>
            Set {change.number} to {change.status}?{" "}
            {change.status === "CLOSED" && "Closure is permanent."}
          </p>
          <button className="primary" onClick={save} disabled={busy}>
            Confirm
          </button>
        </Modal>
      )}
    </>
  );
}
