import axios from "axios";
const client = axios.create({ baseURL: "/api", timeout: 15000 });
export async function request(url, body, method = body ? "post" : "get") {
  try {
    let headers = {};
    if (method !== "get") {
      const { data } = await client.get("/csrf");
      headers[data.headerName] = data.token;
    }
    return (await client({ url, data: body, method, headers })).data;
  } catch (e) {
    const status = e.response?.status;
    if (status === 401 && url != "/login")
      window.dispatchEvent(new Event("expired"));
    throw new Error(
      e.response?.data?.message ||
        (status === 401
          ? "Check your email and password."
          : status === 403
            ? "Access denied. Refresh your session."
            : status === 400
              ? "Please check the form fields."
              : "Could not confirm the result. Check your history before retrying."),
    );
  }
}
export const money = (value) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    String(value),
  );
export const date = (s) =>
  new Date(/[Z+]$/.test(s) ? s : s + "Z").toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
export function csv(entries, number) {
  const rows = [
    [
      "Date (UTC)",
      "Reference",
      "Operation",
      "Direction",
      "Amount INR",
      "Balance INR",
      "Other account",
    ],
    ...entries.map((e) => [
      e.created_at,
      e.reference,
      e.kind,
      e.direction,
      e.amount,
      e.balance_after,
      e.counterparty || "",
    ]),
  ];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([rows.map((row) => row.join(",")).join("\r\n")], {
      type: "text/csv",
    }),
  );
  a.download = "BankEase-" + number + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
