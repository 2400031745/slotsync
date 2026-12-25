import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const TOOLTIP_STYLE = {
  backgroundColor: 'rgba(255, 255, 255, 0.92)',
  backdropFilter: 'blur(16px)',
  borderRadius: '16px',
  border: '1px solid rgba(0, 71, 171, 0.14)',
  boxShadow: '0 16px 36px -12px rgba(0, 71, 171, 0.24)',
};

export function BookingTrendChart({ data = [], height = 260 }) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="ssCobaltGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#0047AB" stopOpacity={0.36} />
              <stop offset="95%" stopColor="#0047AB" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="ssRadiumGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#24F08E" stopOpacity={0.42} />
              <stop offset="95%" stopColor="#24F08E" stopOpacity={0.03} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,71,171,0.08)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: '#475569', fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fill: '#475569', fontSize: 12 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Legend />
          <Area
            type="monotone"
            dataKey="bookings"
            name="Bookings"
            stroke="#0047AB"
            strokeWidth={3}
            fill="url(#ssCobaltGrad)"
          />
          <Area
            type="monotone"
            dataKey="cancellations"
            name="Cancellations"
            stroke="#16C473"
            strokeWidth={2.5}
            fill="url(#ssRadiumGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function UtilizationBarChart({ data = [], height = 270 }) {
  const shortData = data.slice(0, 8).map((d) => ({
    ...d,
    shortName: d.resourceCode || d.resourceName?.slice(0, 12),
  }));
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <BarChart data={shortData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="ssBarCobalt" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1462E8" />
              <stop offset="100%" stopColor="#0047AB" />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,71,171,0.08)" vertical={false} />
          <XAxis dataKey="shortName" tick={{ fill: '#475569', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis domain={[0, 100]} unit="%" tick={{ fill: '#475569', fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip formatter={(val) => [`${val}%`, 'Utilization']} contentStyle={TOOLTIP_STYLE} />
          <Bar dataKey="utilizationPercentage" name="Utilization %" fill="url(#ssBarCobalt)" radius={[10, 10, 0, 0]} maxBarSize={42} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const PIE_PALETTE = ['#0047AB', '#24F08E', '#1462E8', '#002D72', '#5BA4FF', '#12C776'];

export function CategoryPieChart({ data = [], height = 260 }) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius={64} outerRadius={96} paddingAngle={4} cornerRadius={8}>
            {data.map((entry, idx) => (
              <Cell key={entry.name || idx} fill={PIE_PALETTE[idx % PIE_PALETTE.length]} />
            ))}
          </Pie>
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PeakHoursChart({ data = [], height = 250 }) {
  const activeWindow = data.filter((b) => b.hour >= 7 && b.hour <= 22);
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <BarChart data={activeWindow} margin={{ top: 8, right: 10, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="ssPeakRadium" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#39FF14" />
              <stop offset="100%" stopColor="#0047AB" />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,71,171,0.08)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: '#475569', fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fill: '#475569', fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Bar dataKey="bookingCount" name="Bookings" fill="url(#ssPeakRadium)" radius={[8, 8, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
