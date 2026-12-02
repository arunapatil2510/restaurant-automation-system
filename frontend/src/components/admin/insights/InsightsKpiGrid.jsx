import React from 'react';
import {
  IndianRupee,
  ShoppingBag,
  Receipt,
  Utensils,
  TrendingUp,
  TrendingDown,
  Minus,
} from 'lucide-react';

const formatCurrency = (val) =>
  `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

const GrowthIndicator = ({ growthPercent, trend, previousLabel }) => {
  if (trend === 'unavailable' || growthPercent === null || growthPercent === undefined) {
    return (
      <span className="bi-growth-badge unavailable" title="Insufficient prior-period data for comparison">
        No prior baseline
      </span>
    );
  }

  if (trend === 'up') {
    return (
      <span className="bi-growth-badge up">
        <TrendingUp size={13} />
        +{growthPercent}% vs {previousLabel}
      </span>
    );
  }

  if (trend === 'down') {
    return (
      <span className="bi-growth-badge down">
        <TrendingDown size={13} />
        {growthPercent}% vs {previousLabel}
      </span>
    );
  }

  return (
    <span className="bi-growth-badge flat">
      <Minus size={13} />
      0% vs {previousLabel}
    </span>
  );
};

export const InsightsKpiGrid = ({ kpis, previousLabel }) => {
  if (!kpis) return null;

  const { totalRevenue, totalOrders, averageOrderValue, dineInOrders } = kpis;
  const pay = totalRevenue.paymentBreakdown || {};

  const cards = [
    {
      key: 'revenue',
      label: 'Total Revenue',
      value: formatCurrency(totalRevenue.value),
      icon: <IndianRupee size={20} />,
      iconBg: '#dcfce7',
      iconColor: '#15803d',
      growth: totalRevenue,
      subtext: 'Excl. cancelled & refunded',
      extra: (
        <div className="bi-payment-split">
          <span className="bi-pay-chip confirmed">
            Confirmed: {formatCurrency(pay.confirmedRevenue)}
          </span>
          {pay.demoRevenue > 0 && (
            <span className="bi-pay-chip demo">
              Demo Paid: {formatCurrency(pay.demoRevenue)}
            </span>
          )}
          {pay.pendingRevenue > 0 && (
            <span className="bi-pay-chip pending">
              Pending: {formatCurrency(pay.pendingRevenue)}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'orders',
      label: 'Total Orders',
      value: Number(totalOrders.value || 0).toLocaleString('en-IN'),
      icon: <ShoppingBag size={20} />,
      iconBg: '#e0f2fe',
      iconColor: '#0284c7',
      growth: totalOrders,
      subtext:
        totalOrders.cancelledCount > 0
          ? `${totalOrders.cancelledCount} cancelled excluded`
          : 'Active & completed orders',
    },
    {
      key: 'aov',
      label: 'Average Order Value',
      value: formatCurrency(averageOrderValue.value),
      icon: <Receipt size={20} />,
      iconBg: '#fef3c7',
      iconColor: '#d97706',
      growth: averageOrderValue,
      subtext: 'Revenue per valid order',
    },
    {
      key: 'dinein',
      label: 'Dine-in Orders',
      value: Number(dineInOrders.value || 0).toLocaleString('en-IN'),
      icon: <Utensils size={20} />,
      iconBg: '#ede9fe',
      iconColor: '#6d28d9',
      growth: dineInOrders,
      subtext:
        dineInOrders.takeawayCount > 0
          ? `${dineInOrders.takeawayCount} takeaway orders`
          : 'Table QR & kiosk dine-in',
    },
  ];

  return (
    <section className="bi-kpi-grid" aria-label="Key Performance Indicators">
      {cards.map((card) => (
        <div key={card.key} className="bi-kpi-card">
          <div className="bi-kpi-top">
            <span className="bi-kpi-label">{card.label}</span>
            <div
              className="bi-kpi-icon"
              style={{ background: card.iconBg, color: card.iconColor }}
            >
              {card.icon}
            </div>
          </div>

          <div className="bi-kpi-value">{card.value}</div>

          <div className="bi-kpi-footer">
            <GrowthIndicator
              growthPercent={card.growth.growthPercent}
              trend={card.growth.trend}
              previousLabel={previousLabel}
            />
            <span className="bi-kpi-subtext">{card.subtext}</span>
          </div>

          {card.extra || null}
        </div>
      ))}
    </section>
  );
};
