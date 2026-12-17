"use client";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from "recharts";
export function ScoreChart({ data }: { data: { name: string; score: number }[] }) {
  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid stroke="var(--line)" strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="name" tick={{ fill: "var(--muted)", fontSize: 12 }} />
          <YAxis domain={[0, 100]} tick={{ fill: "var(--muted)", fontSize: 12 }} />
          <Tooltip
            contentStyle={{
              background: "var(--panel2)",
              border: "1px solid var(--line)",
              borderRadius: 8,
              color: "var(--text)",
            }}
          />
          <Line
            type="monotone"
            dataKey="score"
            stroke="var(--accent)"
            strokeWidth={3}
            dot={{ r: 4, fill: "var(--accent)" }}
            name="Normalized score %"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
export function AccuracyChart({ data }: { data: { name: string; accuracy: number }[] }) {
  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid stroke="var(--line)" strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="name" tick={{ fill: "var(--muted)", fontSize: 10 }} />
          <YAxis domain={[0, 100]} tick={{ fill: "var(--muted)", fontSize: 12 }} />
          <Tooltip
            contentStyle={{
              background: "var(--panel2)",
              border: "1px solid var(--line)",
              borderRadius: 8,
              color: "var(--text)",
            }}
          />
          <Bar dataKey="accuracy" fill="var(--accent)" radius={[4, 4, 0, 0]} name="Accuracy %" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
