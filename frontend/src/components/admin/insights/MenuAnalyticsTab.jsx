import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { Award, Tag, UtensilsCrossed } from 'lucide-react';

const formatCurrency = (val) =>
  `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;

const DishTooltip = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const dish = payload[0]?.payload;
  return (
    <div className="bi-tooltip">
      <div className="bi-tooltip-label">{dish?.name}</div>
      <div className="bi-tooltip-row">
        <span>Quantity Sold:</span>
        <span className="bi-tooltip-val">{dish?.quantitySold ?? 0}</span>
      </div>
      <div className="bi-tooltip-row">
        <span>Dish Revenue:</span>
        <span className="bi-tooltip-val">{formatCurrency(dish?.revenue)}</span>
      </div>
      <div className="bi-tooltip-row">
        <span>Menu Price:</span>
        <span>{formatCurrency(dish?.price)}</span>
      </div>
    </div>
  );
};

const truncateLabel = (str = '') => (str.length > 18 ? `${str.slice(0, 17)}…` : str);

export const MenuAnalyticsTab = ({ menuAnalytics, meta }) => {
  const topDishes = menuAnalytics?.topDishes || [];
  const leastDishes = menuAnalytics?.leastDishes || [];
  const promoCandidates = menuAnalytics?.promoCandidates || [];
  const summary = menuAnalytics?.summary || {};
  const mix = summary.dietaryMix || { veg: 0, nonveg: 0, egg: 0 };

  if (!meta?.hasEligibleOrders && (summary.catalogCount || 0) === 0) {
    return (
      <div className="bi-empty-box">
        <UtensilsCrossed size={32} color="#94a3b8" />
        <strong>No menu or order data available</strong>
        <span>Add menu items and process orders to unlock dish performance comparisons.</span>
      </div>
    );
  }

  return (
    <div>
      <div className="bi-mini-stats-row">
        <div className="bi-mini-stat">
          <span className="bi-mini-stat-label">Menu Catalog</span>
          <span className="bi-mini-stat-val">
            {summary.availableCount ?? 0} / {summary.catalogCount ?? 0} Available
          </span>
        </div>
        <div className="bi-mini-stat">
          <span className="bi-mini-stat-label">Dishes Ordered</span>
          <span className="bi-mini-stat-val">{summary.orderedDishCount ?? 0}</span>
        </div>
        <div className="bi-mini-stat">
          <span className="bi-mini-stat-label">Total Units Sold</span>
          <span className="bi-mini-stat-val">{summary.totalUnitsSold ?? 0}</span>
        </div>
        <div className="bi-mini-stat">
          <span className="bi-mini-stat-label">Dietary Units Mix</span>
          <span className="bi-mini-stat-val" style={{ fontSize: '0.96rem' }}>
            Veg {mix.veg} · Non-Veg {mix.nonveg} · Egg {mix.egg}
          </span>
        </div>
      </div>

      <div className="bi-charts-grid-2">
        {/* Top 5 Best-Selling Dishes */}
        <div className="bi-chart-card">
          <div className="bi-chart-header">
            <div>
              <h3 className="bi-chart-title">Top 5 Best-Selling Dishes</h3>
              <p className="bi-chart-desc">Ranked by units sold in {meta?.periodLabel}</p>
            </div>
            <Award size={18} color="#15803d" />
          </div>

          {topDishes.length === 0 ? (
            <div className="bi-empty-box" style={{ padding: '1.5rem' }}>
              <span>No dishes sold in {meta?.periodLabel?.toLowerCase()} yet.</span>
            </div>
          ) : (
            <div className="bi-chart-wrap compact">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topDishes}
                  layout="vertical"
                  margin={{ top: 6, right: 20, left: 10, bottom: 6 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={130}
                    tickFormatter={truncateLabel}
                    tick={{ fontSize: 12, fill: '#0f172a', fontWeight: 500 }}
                  />
                  <Tooltip content={<DishTooltip />} />
                  <Bar dataKey="quantitySold" name="Units Sold" radius={[0, 6, 6, 0]} maxBarSize={26}>
                    {topDishes.map((_, idx) => (
                      <Cell key={idx} fill={idx === 0 ? '#1b5e20' : '#2e7d32'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Least Ordered Dishes */}
        <div className="bi-chart-card">
          <div className="bi-chart-header">
            <div>
              <h3 className="bi-chart-title">Least Ordered Dishes</h3>
              <p className="bi-chart-desc">Available dishes with lowest order volume</p>
            </div>
          </div>

          {leastDishes.length === 0 ? (
            <div className="bi-empty-box" style={{ padding: '1.5rem' }}>
              <span>No underperforming dishes identified.</span>
            </div>
          ) : (
            <div className="bi-chart-wrap compact">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={leastDishes}
                  layout="vertical"
                  margin={{ top: 6, right: 20, left: 10, bottom: 6 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={130}
                    tickFormatter={truncateLabel}
                    tick={{ fontSize: 12, fill: '#0f172a', fontWeight: 500 }}
                  />
                  <Tooltip content={<DishTooltip />} />
                  <Bar
                    dataKey="quantitySold"
                    name="Units Sold"
                    fill="#f59e0b"
                    radius={[0, 6, 6, 0]}
                    maxBarSize={26}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Promotional Candidates */}
        <div className="bi-chart-card full-span">
          <div className="bi-chart-header">
            <div>
              <h3 className="bi-chart-title">Dishes That Could Benefit From Promotional Offers</h3>
              <p className="bi-chart-desc">
                Available menu items lagging behind average dish velocity
              </p>
            </div>
            <Tag size={18} color="#d97706" />
          </div>

          {promoCandidates.length === 0 ? (
            <div className="bi-empty-box" style={{ padding: '1.25rem' }}>
              <span>All active menu items are performing evenly or no order baseline exists yet.</span>
            </div>
          ) : (
            <div className="bi-promo-grid">
              {promoCandidates.map((item) => (
                <div key={item.id} className="bi-promo-card">
                  <div className="bi-promo-top">
                    <span className="bi-promo-name">{item.name}</span>
                    <span className="bi-promo-sold">{item.quantitySold} sold</span>
                  </div>
                  <p className="bi-promo-reason">{item.reason}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
