import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Send,
  Plus,
  Download,
  X,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { request, money, csv, date } from "./api";
const Trend = lazy(() => import("./Trend"));
const labels = {
  DEPOSIT: "Deposit",
  WITHDRAWAL: "Withdraw",
  TRANSFER: "Transfer",
  OPEN: "Open account",
};
export function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-label={title}
    >
      <div className="row">
        <h3>{title}</h3>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Action({ action, account, close, done }) {
  const [review, set] = useState(null),
    [busy, spin] = useState(false),
    [error, notify] = useState("");
  async function confirm() {
    if (busy) return;
    spin(true);
    notify("");
    try {
      const data = await request(
        action === "OPEN" ? "/accounts" : "/payments",
        review,
      );
      done(data);
    } catch (e) {
      notify(e.message);
    } finally {
      spin(false);
    }
  }
  return (
    <Modal title={labels[action]} close={() => !busy && close()}>
      {review ? (
        <>
          <p>Confirm this simulated operation.</p>
          <div className="summary">
            {review.type || money(review.amount)}
            <p>
              {account && "Account " + account.accountNumber}
              {review.recipient && " → " + review.recipient}
            </p>
          </div>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy} onClick={confirm}>
            {busy ? "Processing…" : "Confirm"}
          </button>
          <button
            className="text"
            disabled={busy}
            onClick={() => {
              notify("");
              set(null);
            }}
          >
            Go back
          </button>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fields = Object.fromEntries(new FormData(e.currentTarget));
            set(
              action === "OPEN"
                ? fields
                : {
                    accountId: account.accountId,
                    kind: action,
                    requestKey: crypto.randomUUID(),
                    ...fields,
                  },
            );
          }}
        >
          {action === "OPEN" ? (
            <label>
              Account type
              <select name="type">
                <option>SAVINGS</option>
                <option>CURRENT</option>
              </select>
            </label>
          ) : (
            <>
              <p>
                {account.accountNumber} · {money(account.balance)} available
              </p>
              {action === "TRANSFER" && (
                <label>
                  Recipient account number
                  <input
                    name="recipient"
                    required
                    inputMode="numeric"
                    pattern="[0-9]{12}"
                    maxLength="12"
                    placeholder="12 digits"
                  />
                </label>
              )}
              <label>
                Amount (₹)
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  max="999999999999.99"
                  name="amount"
                  placeholder="0.00"
                />
              </label>
            </>
          )}
          <button className="primary">
            Review <ArrowRight size={17} />
          </button>
        </form>
      )}
    </Modal>
  );
}
function History({ entries, account, full }) {
  const [term, search] = useState(""),
    [page, set] = useState(0);
  const matches = entries.filter((e) =>
    [e.kind, e.direction, e.reference, e.counterparty, date(e.created_at)]
      .join(" ")
      .toLowerCase()
      .includes(term.toLowerCase()),
  );
  const rows = full
    ? matches.slice(page * 8, page * 8 + 8)
    : entries.slice(0, 5);
  return (
    <section className="panel history">
      <div className="row">
        <h3>{full ? "Account statement" : "Recent activity"}</h3>
        {full ? (
          <button
            className="secondary"
            onClick={() => csv(matches, account.accountNumber)}
          >
            <Download size={16} />
            CSV
          </button>
        ) : (
          <Link className="text" to="/history">
            See all →
          </Link>
        )}
      </div>
      {full && (
        <input
          type="search"
          aria-label="Search transactions"
          placeholder="Search by type, date, account or reference"
          value={term}
          onChange={(e) => {
            search(e.target.value);
            set(0);
          }}
        />
      )}
      {!rows.length && (
        <p className="empty">
          {entries.length
            ? "No matching transactions."
            : "Make your first deposit to start your statement."}
        </p>
      )}
      {rows.map((e) => {
        const credit = e.direction === "CREDIT";
        return (
          <details key={e.reference}>
            <summary>
              <span className={credit ? "badge" : "badge debit"}>
                {credit ? <ArrowDownLeft /> : <ArrowUpRight />}
              </span>
              <span>
                <b>
                  {e.kind === "TRANSFER"
                    ? (credit ? "Received from " : "Sent to ") + e.counterparty
                    : e.kind === "DEPOSIT"
                      ? "Deposit"
                      : "Withdrawal"}
                </b>
                <small>{date(e.created_at)}</small>
              </span>
              <strong className={credit ? "green" : ""}>
                {credit ? "+" : "−"}
                {money(e.amount)}
              </strong>
            </summary>
            <p>
              Closing balance {money(e.balance_after)}
              <br />
              Reference {e.reference}
            </p>
          </details>
        );
      })}
      {full && matches.length > 8 && (
        <div className="row">
          <button disabled={!page} onClick={() => set(page - 1)}>
            Previous
          </button>
          {page + 1} / {Math.ceil(matches.length / 8)}
          <button
            disabled={(page + 1) * 8 >= matches.length}
            onClick={() => set(page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}
export default function Customer({ user, history }) {
  const [data, set] = useState(null),
    [action, show] = useState(null),
    [message, notify] = useState(""),
    [loading, spin] = useState(false);
  const sequence = useRef(0);
  async function load(id, notice = "") {
    const seq = ++sequence.current;
    spin(true);
    notify(notice);
    try {
      const accounts = await request("/accounts");
      const account =
        accounts.find(
          (a) => a.accountId === Number(id || sessionStorage.account),
        ) || accounts[0];
      const entries = account
        ? await request("/accounts/" + account.accountId + "/entries")
        : [];
      if (seq === sequence.current) {
        sessionStorage.account = account?.accountId;
        set({ accounts, account, entries });
      }
    } catch (e) {
      if (seq === sequence.current) {
        set(null);
        notify(notice + " " + e.message);
      }
    } finally {
      if (seq === sequence.current) spin(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  const { accounts, account, entries } = data || {};
  return (
    <>
      <div className="row">
        <h2>{history ? "Transactions" : "Hello, " + user.first_name}</h2>
        <button className="secondary" disabled={loading} onClick={() => load()}>
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>
      {message && <p role="status">{message}</p>}
      {data && (
        <div className="row tools">
          <select
            aria-label="Selected account"
            disabled={loading}
            value={account?.accountId || ""}
            onChange={(e) => load(e.target.value)}
          >
            {accounts.map((a) => (
              <option key={a.accountId} value={a.accountId}>
                {a.accountType} • {a.accountNumber}
              </option>
            ))}
          </select>
          <button onClick={() => show("OPEN")} className="text">
            <Plus size={18} />
            Open account
          </button>
        </div>
      )}
      {account && (
        <>
          {!history && (
            <div className="columns">
              <section className="balance">
                <div className="row">
                  <span>Available balance</span>
                  <small>{account.accountStatus}</small>
                </div>
                <h2>{money(account.balance)}</h2>
                <p>{account.accountNumber}</p>
                <div className="actions">
                  {[
                    [ArrowDownLeft, "DEPOSIT"],
                    [ArrowUpRight, "WITHDRAWAL"],
                    [Send, "TRANSFER"],
                  ].map(([Icon, k]) => (
                    <button
                      key={k}
                      disabled={loading || account.accountStatus !== "ACTIVE"}
                      onClick={() => show(k)}
                    >
                      <Icon size={18} />
                      {labels[k]}
                    </button>
                  ))}
                </div>
                {account.accountStatus !== "ACTIVE" && (
                  <p>Payments are disabled for this account.</p>
                )}
              </section>
              <section className="panel">
                <h3>Balance trend</h3>
                <p>After your last 12 transactions</p>
                {entries.length ? (
                  <Suspense fallback="Loading chart…">
                    <Trend entries={entries} />
                  </Suspense>
                ) : (
                  <p className="empty">
                    Your chart will appear after a deposit.
                  </p>
                )}
              </section>
            </div>
          )}
          <History
            key={account.accountId}
            full={history}
            account={account}
            entries={entries}
          />
        </>
      )}
      {action && (
        <Action
          account={account}
          action={action}
          close={() => show(null)}
          done={(data) => {
            show(null);
            load(
              data.accountId || account?.accountId,
              data.reference
                ? "Completed • " + data.reference
                : "New account opened.",
            );
          }}
        />
      )}
    </>
  );
}
