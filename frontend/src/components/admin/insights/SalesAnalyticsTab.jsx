import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { TrendingUp } from 'lucide-react';

const formatCurrency = (val) =>
  `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;

const SalesTooltip = ({ active, payload, label, hasPreviousData }) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;

  return (
    <div className="bi-tooltip">
      <div className="bi-tooltip-label">{label}</div>
      <div className="bi-tooltip-row">
        <span>Revenue:</span>
        <span className="bi-tooltip-val">{formatCurrency(point?.revenue)}</span>
      </div>
      <div className="bi-tooltip-row">
        <span>Orders:</span>
        <span className="bi-tooltip-val">{point?.orders ?? 0}</span>
      </div>
      {hasPreviousData && (
        <div className="bi-tooltip-row">
          <span>Prior Period ({point?.previousLabel || 'Prev'}):</span>
          <span>{formatCurrency(point?.previousRevenue)}</span>
        </div>
      )}
    </div>
  );
};

export const SalesAnalyticsTab = ({ salesAnalytics, meta, kpis }) => {
  const series = salesAnalytics?.series || [];
  const hasPreviousData = Boolean(meta?.hasPreviousData);
  const hasEligibleOrders = Boolean(meta?.hasEligibleOrders);

  if (!hasEligibleOrders || series.length === 0) {
    return (
      <div className="bi-empty-box">
        <TrendingUp size={32} color="#94a3b8" />
        <strong>No sales activity in {meta?.periodLabel || 'this period'}</strong>
        <span>
          Revenue and order volume charts will populate automatically once non-cancelled orders are recorded.
        </span>
      </div>
    );
  }

  return (
    <div>
      <div className="bi-mini-stats-row">
        <div className="bi-mini-stat">
          <span className="bi-mini-stat-label">Current Period Revenue</span>
          <span className="bi-mini-stat-val">{formatCurrency(kpis?.totalRevenue?.value)}</span>
        </div>
        <div className="bi-mini-stat">
          <span className="bi-mini-stat-label">Previous Period Revenue</span>
          <span className="bi-mini-stat-val">
            {hasPreviousData ? formatCurrency(salesAnalytics?.previousTotalRevenue) : 'Unavailable'}
          </span>
        </div>
        <div className="bi-mini-stat">
          <span className="bi-mini-stat-label">Granularity</span>
          <span className="bi-mini-stat-val">
            {salesAnalytics?.bucketType === 'hour' ? 'Hourly Breakdown' : 'Daily Trend'}
          </span>
        </div>
      </div>

      <div className="bi-charts-grid-2">
        <div className="bi-chart-card full-span">
          <div className="bi-chart-header">
            <div>
              <h3 className="bi-chart-title">
                Revenue Trend ({salesAnalytics?.bucketType === 'hour' ? 'Hourly' : 'Daily'})
              </h3>
              <p className="bi-chart-desc">
                {hasPreviousData
                  ? `Comparing ${meta.periodLabel} against ${meta.previousPeriodLabel}`
                  : `Showing ${meta.periodLabel} revenue performance (no prior-period baseline yet)`}
              </p>
            </div>
          </div>

          <div className="bi-chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="biRevenueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1b5e20" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#1b5e20" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="biPrevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#94a3b8" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={{ stroke: '#cbd5e1' }}
                  minTickGap={18}
                />
                <YAxis
                  tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={false}
                  width={60}
                />
                <Tooltip content={<SalesTooltip hasPreviousData={hasPreviousData} />} />
                {hasPreviousData && <Legend verticalAlign="top" height={30} />}
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name={meta.periodLabel}
                  stroke="#1b5e20"
                  strokeWidth={2.5}
                  fill="url(#biRevenueGrad)"
                  activeDot={{ r: 5, fill: '#1b5e20' }}
                />
                {hasPreviousData && (
                  <Area
                    type="monotone"
                    dataKey="previousRevenue"
                    name={meta.previousPeriodLabel}
                    stroke="#94a3b8"
                    strokeWidth={2}
                    strokeDasharray="5 5"
                    fill="url(#biPrevGrad)"
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bi-chart-card full-span">
          <div className="bi-chart-header">
            <div>
              <h3 className="bi-chart-title">Order Volume Trend</h3>
              <p className="bi-chart-desc">
                Valid orders processed across {meta?.periodLabel?.toLowerCase()}
              </p>
            </div>
          </div>

          <div className="bi-chart-wrap compact">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={{ stroke: '#cbd5e1' }}
                  minTickGap={18}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={false}
                  width={40}
                />
                <Tooltip content={<SalesTooltip hasPreviousData={hasPreviousData} />} />
                <Bar
                  dataKey="orders"
                  name="Orders"
                  fill="#2e7d32"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                />
                {hasPreviousData && (
                  <Bar
                    dataKey="previousOrders"
                    name={meta.previousPeriodLabel}
                    fill="#cbd5e1"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                  />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
