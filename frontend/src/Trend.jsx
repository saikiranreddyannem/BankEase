import { AreaChart, Area, ResponsiveContainer, Tooltip } from "recharts";
import { money } from "./api";
export default function Trend({ entries }) {
  const data = entries
    .slice(0, 12)
    .reverse()
    .map((e) => ({ balance: Number(e.balance_after), exact: e.balance_after }));
  return (
    <ResponsiveContainer width="100%" height={150}>
      <AreaChart
        data={data}
        margin={{ top: 14, right: 10, bottom: 0, left: 10 }}
      >
        <defs>
          <linearGradient id="mint" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#73d8b1" />
            <stop offset="1" stopColor="#e5fff7" stopOpacity=".2" />
          </linearGradient>
        </defs>
        <Tooltip
          formatter={(_, k, item) => [money(item.payload.exact), "Balance"]}
          labelFormatter={() => ""}
        />
        <Area
          type="monotone"
          dataKey="balance"
          stroke="#097b67"
          strokeWidth={3}
          fill="url(#mint)"
          dot={{ r: 3 }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
