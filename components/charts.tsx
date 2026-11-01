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
          <CartesianGrid stroke="#34384c" strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="name" tick={{ fill: "#959cb3", fontSize: 12 }} />
          <YAxis domain={[0, 100]} tick={{ fill: "#959cb3", fontSize: 12 }} />
          <Tooltip
            contentStyle={{
              background: "#151927",
              border: "1px solid #34384c",
              borderRadius: 8,
              color: "#fff",
            }}
          />
          <Line
            type="monotone"
            dataKey="score"
            stroke="#a48aff"
            strokeWidth={3}
            dot={{ r: 4, fill: "#a48aff" }}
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
          <CartesianGrid stroke="#34384c" strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="name" tick={{ fill: "#959cb3", fontSize: 10 }} />
          <YAxis domain={[0, 100]} tick={{ fill: "#959cb3", fontSize: 12 }} />
          <Tooltip
            contentStyle={{
              background: "#151927",
              border: "1px solid #34384c",
              borderRadius: 8,
              color: "#fff",
            }}
          />
          <Bar dataKey="accuracy" fill="#a48aff" radius={[4, 4, 0, 0]} name="Accuracy %" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
