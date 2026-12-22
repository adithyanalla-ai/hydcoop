"use client";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from "recharts";
const inr = (v: number) => "₹" + v.toLocaleString("en-IN");
function Chart({ data, keys, stacked }: { data: Record<string, string | number>[]; keys: string[]; stacked?: boolean }) {
  return (
    <div className="h-72 w-full min-w-0" role="img" aria-label={`Chart of ${keys.join(" and ")} by month. The same figures are listed in the table.`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ left: 0, right: 4 }}>
          <CartesianGrid vertical={false} stroke="#E3E8E1" />
          <XAxis dataKey="month" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} width={56} tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(v))} />
          <Tooltip formatter={(v) => inr(Number(v))} />
          <Legend />
          {keys.map((k, i) => <Bar key={k} dataKey={k} stackId={stacked ? "a" : undefined} fill={i ? "#A96917" : "#086B3B"} isAnimationActive={false} />)}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
export const PaymentChart = ({ data }: { data: Record<string, string | number>[] }) => <Chart data={data} keys={["Principal", "Interest"]} stacked />;
export const RecoveryChart = ({ data }: { data: Record<string, string | number>[] }) => <Chart data={data} keys={["Demand", "Recovered"]} />;
