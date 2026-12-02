import React from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
} from 'recharts';
import { Clock, CheckCircle2, XCircle, Flame } from 'lucide-react';

const DONUT_COLORS = ['#1b5e20', '#0284c7'];

const getHeatStyle = (count, maxCount) => {
  if (!count || maxCount <= 0) {
    return { background: '#f1f5f9', color: '#94a3b8' };
  }
  const ratio = count / maxCount;
  if (ratio >= 0.75) return { background: '#14532d', color: '#ffffff' };
  if (ratio >= 0.5) return { background: '#1b5e20', color: '#ffffff' };
  if (ratio >= 0.25) return { background: '#4ade80', color: '#052e16' };
  return { background: '#dcfce7', color: '#166534' };
};

const formatHourCompact = (hour) => {
  if (hour === 0) return '12a';
  if (hour < 12) return `${hour}a`;
  if (hour === 12) return '12p';
  return `${hour - 12}p`;
};

const DonutTooltip = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const entry = payload[0];
  return (
    <div className="bi-tooltip">
      <div className="bi-tooltip-label">{entry.name}</div>
      <div className="bi-tooltip-row">
        <span>Orders:</span>
        <span className="bi-tooltip-val">{entry.value}</span>
      </div>
    </div>
  );
};

export const OperationsAnalyticsTab = ({ operationsAnalytics, meta }) => {
  const heatmap = operationsAnalytics?.heatmap || [];
  const peakHours = operationsAnalytics?.peakHours || [];
  const busiestDay = operationsAnalytics?.busiestDay;
  const diningDistribution = operationsAnalytics?.diningDistribution || [];
  const statusStats = operationsAnalytics?.statusStats || {};

  if (!meta?.hasOrders) {
    return (
      <div className="bi-empty-box">
        <Clock size={32} color="#94a3b8" />
        <strong>No operational data in {meta?.periodLabel || 'this period'}</strong>
        <span>
          Peak ordering hours, dine-in distribution, and completion stats will appear as orders arrive.
        </span>
      </div>
    );
  }

  const maxCellCount = heatmap.reduce(
    (max, row) => Math.max(max, ...(row.hours || [0])),
    0
  );
  const totalDining = diningDistribution.reduce((sum, item) => sum + (item.value || 0), 0);

  return (
    <div>
      <div className="bi-mini-stats-row">
        <div className="bi-mini-stat">
          <span className="bi-mini-stat-label">Busiest Hour</span>
          <span className="bi-mini-stat-val">
            {peakHours.length > 0 ? `${peakHours[0].label} (${peakHours[0].orders})` : 'No peak yet'}
          </span>
        </div>
        <div className="bi-mini-stat">
          <span className="bi-mini-stat-label">Busiest Day</span>
          <span className="bi-mini-stat-val">
            {busiestDay ? `${busiestDay.day} (${busiestDay.orders})` : 'No data'}
          </span>
        </div>
        <div className="bi-mini-stat">
          <span className="bi-mini-stat-label">Completed Orders</span>
          <span className="bi-mini-stat-val" style={{ color: '#15803d' }}>
            {statusStats.completedOrders ?? 0} ({statusStats.completionRate ?? 0}%)
          </span>
        </div>
        <div className="bi-mini-stat">
          <span className="bi-mini-stat-label">Cancelled Orders</span>
          <span className="bi-mini-stat-val" style={{ color: '#b91c1c' }}>
            {statusStats.cancelledOrders ?? 0} ({statusStats.cancellationRate ?? 0}%)
          </span>
        </div>
      </div>

      <div className="bi-charts-grid-2">
        {/* Peak Ordering Hours Heatmap */}
        <div className="bi-chart-card full-span">
          <div className="bi-chart-header">
            <div>
              <h3 className="bi-chart-title">Peak Ordering Hours Heatmap</h3>
              <p className="bi-chart-desc">
                Order intensity across days of the week and hours of the day
              </p>
            </div>
            <Flame size={18} color="#ea580c" />
          </div>

          <div className="bi-heatmap-scroll">
            <table className="bi-heatmap-table" aria-label="Hourly order heatmap">
              <thead>
                <tr>
                  <th className="bi-heatmap-th" style={{ textAlign: 'left' }}>Day</th>
                  {Array.from({ length: 24 }, (_, hour) => (
                    <th key={hour} className="bi-heatmap-th">
                      {formatHourCompact(hour)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {heatmap.map((row) => (
                  <tr key={row.day}>
                    <td className="bi-heatmap-day">{row.day}</td>
                    {(row.hours || []).map((count, hour) => {
                      const style = getHeatStyle(count, maxCellCount);
                      return (
                        <td
                          key={hour}
                          className="bi-heatmap-cell"
                          style={style}
                          title={`${row.day} at ${formatHourCompact(hour)}: ${count} order${count === 1 ? '' : 's'}`}
                        >
                          {count > 0 ? count : ''}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bi-heatmap-legend">
            <span>Less</span>
            <span className="bi-legend-swatch" style={{ background: '#f1f5f9' }} />
            <span className="bi-legend-swatch" style={{ background: '#dcfce7' }} />
            <span className="bi-legend-swatch" style={{ background: '#4ade80' }} />
            <span className="bi-legend-swatch" style={{ background: '#1b5e20' }} />
            <span className="bi-legend-swatch" style={{ background: '#14532d' }} />
            <span>More</span>
          </div>
        </div>

        {/* Dine-in vs Takeaway Doughnut */}
        <div className="bi-chart-card">
          <div className="bi-chart-header">
            <div>
              <h3 className="bi-chart-title">Dine-in vs Takeaway</h3>
              <p className="bi-chart-desc">Order channel distribution</p>
            </div>
          </div>

          {totalDining === 0 ? (
            <div className="bi-empty-box" style={{ padding: '1.5rem' }}>
              <span>No active or completed orders in this period.</span>
            </div>
          ) : (
            <div className="bi-doughnut-wrap">
              <div className="bi-doughnut-center">
                <span className="bi-doughnut-total">{totalDining}</span>
                <span className="bi-doughnut-label">Valid Orders</span>
              </div>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={diningDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="46%"
                    innerRadius={62}
                    outerRadius={88}
                    paddingAngle={diningDistribution.every((d) => d.value > 0) ? 4 : 0}
                  >
                    {diningDistribution.map((_, idx) => (
                      <Cell key={idx} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={<DonutTooltip />} />
                  <Legend verticalAlign="bottom" height={32} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Completion & Cancellation Summary */}
        <div className="bi-chart-card">
          <div className="bi-chart-header">
            <div>
              <h3 className="bi-chart-title">Order Fulfilment Health</h3>
              <p className="bi-chart-desc">Completed, in-progress, and cancelled breakdown</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div className="bi-mini-stat" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <CheckCircle2 size={18} color="#15803d" />
                <div>
                  <span className="bi-mini-stat-label">Completed Orders</span>
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    {statusStats.completionRate ?? 0}% of all tickets
                  </span>
                </div>
              </div>
              <span className="bi-mini-stat-val" style={{ marginTop: 0 }}>
                {statusStats.completedOrders ?? 0}
              </span>
            </div>

            <div className="bi-mini-stat" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <Clock size={18} color="#0284c7" />
                <div>
                  <span className="bi-mini-stat-label">Active / In-Progress</span>
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    New, preparing, or ready
                  </span>
                </div>
              </div>
              <span className="bi-mini-stat-val" style={{ marginTop: 0 }}>
                {statusStats.activeOrders ?? 0}
              </span>
            </div>

            <div className="bi-mini-stat" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <XCircle size={18} color="#b91c1c" />
                <div>
                  <span className="bi-mini-stat-label">Cancelled Orders</span>
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    {statusStats.cancellationRate ?? 0}% cancellation rate
                  </span>
                </div>
              </div>
              <span className="bi-mini-stat-val" style={{ marginTop: 0, color: '#b91c1c' }}>
                {statusStats.cancelledOrders ?? 0}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
