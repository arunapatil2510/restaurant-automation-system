const { GoogleGenAI, Type } = require('@google/genai');
const Order = require('../models/Order');
const MenuItem = require('../models/MenuItem');

const VALID_PERIODS = ['today', '7d', '30d'];
const EXCLUDED_ORDER_STATUSES = new Set(['cancelled', 'refunded']);
const DEMO_PAYMENT_METHODS = new Set(['upi_demo', 'card_demo']);
const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_ORDER_MON_FIRST = [1, 2, 3, 4, 5, 6, 0];

const INSIGHT_CATEGORIES = [
  'Revenue Opportunities',
  'Menu Strategy',
  'Staff Management',
  'Promotional Strategy',
  'Operational Improvements',
];

class AnalyticsServiceError extends Error {
  constructor(code, statusCode, message) {
    super(message);
    this.name = 'AnalyticsServiceError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

const normalizePeriod = (period) => {
  if (!period) return '7d';
  const cleaned = String(period).trim().toLowerCase();
  if (!VALID_PERIODS.includes(cleaned)) {
    throw new AnalyticsServiceError(
      'INVALID_PERIOD',
      400,
      `Invalid period '${period}'. Supported periods: ${VALID_PERIODS.join(', ')}.`
    );
  }
  return cleaned;
};

const startOfLocalDay = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

const addDays = (date, days) => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};

const formatDateKey = (date) => {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatShortDayLabel = (date) =>
  new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

const formatHourLabel = (hour) => {
  if (hour === 0) return '12 AM';
  if (hour < 12) return `${hour} AM`;
  if (hour === 12) return '12 PM';
  return `${hour - 12} PM`;
};

const getDateRanges = (period, now = new Date()) => {
  const todayStart = startOfLocalDay(now);

  if (period === 'today') {
    const previousStart = addDays(todayStart, -1);
    return {
      period,
      label: 'Today',
      previousLabel: 'Yesterday',
      bucketType: 'hour',
      currentStart: todayStart,
      currentEnd: now,
      previousStart,
      previousEnd: todayStart,
    };
  }

  const days = period === '30d' ? 30 : 7;
  const currentStart = addDays(todayStart, -(days - 1));
  const previousStart = addDays(currentStart, -days);

  return {
    period,
    label: period === '30d' ? 'Last 30 Days' : 'Last 7 Days',
    previousLabel: period === '30d' ? 'Previous 30 Days' : 'Previous 7 Days',
    bucketType: 'day',
    days,
    currentStart,
    currentEnd: now,
    previousStart,
    previousEnd: currentStart,
  };
};

const isExcludedOrder = (order) =>
  EXCLUDED_ORDER_STATUSES.has(String(order?.orderStatus || '').toLowerCase());

const isTakeawayOrder = (order) => {
  const explicitType = String(order?.orderType || order?.diningMode || '').toLowerCase();
  if (explicitType === 'takeaway' || explicitType === 'parcel') return true;
  if (explicitType === 'dine_in' || explicitType === 'dine-in') return false;
  if (order?.tableNumber !== undefined && order?.tableNumber !== null && Number(order.tableNumber) <= 0) {
    return true;
  }
  const combinedText = `${order?.notes || ''} ${order?.customerName || ''}`;
  return /\b(takeaway|take-away|take away|parcel|to-go)\b/i.test(combinedText);
};

const roundCurrency = (value) => Math.round((Number(value) || 0) * 100) / 100;

const computeGrowth = (currentValue, previousValue, hasPreviousBaseline) => {
  if (!hasPreviousBaseline || previousValue <= 0) {
    return {
      growthPercent: null,
      trend: 'unavailable',
      previousValue: hasPreviousBaseline ? roundCurrency(previousValue) : null,
    };
  }

  const pct = Number((((currentValue - previousValue) / previousValue) * 100).toFixed(1));
  return {
    growthPercent: pct,
    trend: pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat',
    previousValue: roundCurrency(previousValue),
  };
};

const aggregatePeriodMetrics = (orders) => {
  let totalAllOrders = 0;
  let eligibleOrders = 0;
  let completedOrders = 0;
  let cancelledOrders = 0;
  let activeOrders = 0;
  let dineInOrders = 0;
  let takeawayOrders = 0;

  let totalRevenue = 0;
  let confirmedRevenue = 0;
  let confirmedOrders = 0;
  let demoRevenue = 0;
  let demoOrders = 0;
  let pendingRevenue = 0;
  let pendingOrders = 0;

  for (const order of orders) {
    totalAllOrders += 1;
    const status = String(order.orderStatus || '').toLowerCase();

    if (isExcludedOrder(order)) {
      cancelledOrders += 1;
      continue;
    }

    eligibleOrders += 1;
    if (status === 'completed') {
      completedOrders += 1;
    } else {
      activeOrders += 1;
    }

    if (isTakeawayOrder(order)) {
      takeawayOrders += 1;
    } else {
      dineInOrders += 1;
    }

    const amount = Number(order.totalAmount) || 0;
    totalRevenue += amount;

    const paymentStatus = String(order.paymentStatus || '').toLowerCase();
    const paymentMethod = String(order.paymentMethod || '').toLowerCase();

    if (paymentStatus === 'paid' && !DEMO_PAYMENT_METHODS.has(paymentMethod)) {
      confirmedRevenue += amount;
      confirmedOrders += 1;
    } else if (paymentStatus === 'paid' && DEMO_PAYMENT_METHODS.has(paymentMethod)) {
      demoRevenue += amount;
      demoOrders += 1;
    } else {
      pendingRevenue += amount;
      pendingOrders += 1;
    }
  }

  const averageOrderValue = eligibleOrders > 0 ? totalRevenue / eligibleOrders : 0;

  return {
    totalAllOrders,
    eligibleOrders,
    completedOrders,
    cancelledOrders,
    activeOrders,
    dineInOrders,
    takeawayOrders,
    totalRevenue: roundCurrency(totalRevenue),
    averageOrderValue: roundCurrency(averageOrderValue),
    paymentBreakdown: {
      confirmedRevenue: roundCurrency(confirmedRevenue),
      confirmedOrders,
      demoRevenue: roundCurrency(demoRevenue),
      demoOrders,
      pendingRevenue: roundCurrency(pendingRevenue),
      pendingOrders,
    },
  };
};

const buildSalesSeries = (currentOrders, previousOrders, ranges) => {
  const currentEligible = currentOrders.filter((o) => !isExcludedOrder(o));
  const previousEligible = previousOrders.filter((o) => !isExcludedOrder(o));

  if (ranges.bucketType === 'hour') {
    const curBuckets = Array.from({ length: 24 }, (_, hour) => ({
      key: String(hour),
      label: formatHourLabel(hour),
      revenue: 0,
      orders: 0,
      previousRevenue: 0,
      previousOrders: 0,
    }));

    for (const order of currentEligible) {
      const hour = new Date(order.createdAt).getHours();
      curBuckets[hour].revenue += Number(order.totalAmount) || 0;
      curBuckets[hour].orders += 1;
    }

    for (const order of previousEligible) {
      const hour = new Date(order.createdAt).getHours();
      curBuckets[hour].previousRevenue += Number(order.totalAmount) || 0;
      curBuckets[hour].previousOrders += 1;
    }

    return curBuckets.map((b) => ({
      ...b,
      revenue: roundCurrency(b.revenue),
      previousRevenue: roundCurrency(b.previousRevenue),
    }));
  }

  const daysCount = ranges.days;
  const currentMap = new Map();
  const previousMap = new Map();

  for (const order of currentEligible) {
    const key = formatDateKey(order.createdAt);
    const entry = currentMap.get(key) || { revenue: 0, orders: 0 };
    entry.revenue += Number(order.totalAmount) || 0;
    entry.orders += 1;
    currentMap.set(key, entry);
  }

  for (const order of previousEligible) {
    const key = formatDateKey(order.createdAt);
    const entry = previousMap.get(key) || { revenue: 0, orders: 0 };
    entry.revenue += Number(order.totalAmount) || 0;
    entry.orders += 1;
    previousMap.set(key, entry);
  }

  const series = [];
  for (let i = 0; i < daysCount; i += 1) {
    const curDate = addDays(ranges.currentStart, i);
    const prevDate = addDays(ranges.previousStart, i);
    const curKey = formatDateKey(curDate);
    const prevKey = formatDateKey(prevDate);
    const curData = currentMap.get(curKey) || { revenue: 0, orders: 0 };
    const prevData = previousMap.get(prevKey) || { revenue: 0, orders: 0 };

    series.push({
      key: curKey,
      label: formatShortDayLabel(curDate),
      previousLabel: formatShortDayLabel(prevDate),
      revenue: roundCurrency(curData.revenue),
      orders: curData.orders,
      previousRevenue: roundCurrency(prevData.revenue),
      previousOrders: prevData.orders,
    });
  }

  return series;
};

const buildMenuAnalytics = (currentOrders, menuItems) => {
  const eligibleOrders = currentOrders.filter((o) => !isExcludedOrder(o));
  const menuById = new Map();
  const menuByName = new Map();

  for (const item of menuItems) {
    const idStr = String(item._id);
    const nameKey = String(item.name || '').trim().toLowerCase();
    menuById.set(idStr, item);
    if (nameKey) menuByName.set(nameKey, item);
  }

  const salesMap = new Map();
  const dietaryCounts = { veg: 0, nonveg: 0, egg: 0 };

  for (const item of menuItems) {
    const key = String(item._id);
    salesMap.set(key, {
      id: key,
      name: item.name,
      categorySlug: item.categorySlug || 'uncategorized',
      type: item.type || 'veg',
      price: Number(item.price) || 0,
      isAvailable: item.isAvailable !== false,
      isSpecial: Boolean(item.isSpecial),
      quantitySold: 0,
      revenue: 0,
      orderAppearances: 0,
    });
  }

  for (const order of eligibleOrders) {
    const seenInOrder = new Set();
    for (const line of order.items || []) {
      const lineId = line.menuItemId ? String(line.menuItemId) : null;
      const lineNameKey = String(line.name || '').trim().toLowerCase();
      const matchedMenu =
        (lineId && menuById.get(lineId)) ||
        (lineNameKey && menuByName.get(lineNameKey)) ||
        null;

      const key = matchedMenu ? String(matchedMenu._id) : `unlisted:${lineNameKey || line.name}`;
      if (!salesMap.has(key)) {
        salesMap.set(key, {
          id: key,
          name: line.name,
          categorySlug: 'other',
          type: line.type || 'veg',
          price: Number(line.price) || 0,
          isAvailable: true,
          isSpecial: false,
          quantitySold: 0,
          revenue: 0,
          orderAppearances: 0,
        });
      }

      const qty = Number(line.quantity) || 1;
      const lineRev = (Number(line.price) || 0) * qty;
      const record = salesMap.get(key);
      record.quantitySold += qty;
      record.revenue += lineRev;
      if (!seenInOrder.has(key)) {
        record.orderAppearances += 1;
        seenInOrder.add(key);
      }

      const itemType = String(record.type || 'veg').toLowerCase();
      if (itemType === 'nonveg' || itemType === 'egg') {
        dietaryCounts[itemType] += qty;
      } else {
        dietaryCounts.veg += qty;
      }
    }
  }

  const allDishes = Array.from(salesMap.values()).map((d) => ({
    ...d,
    revenue: roundCurrency(d.revenue),
  }));

  const soldDishes = allDishes
    .filter((d) => d.quantitySold > 0)
    .sort((a, b) => b.quantitySold - a.quantitySold || b.revenue - a.revenue);

  const topDishes = soldDishes.slice(0, 5);
  const topIds = new Set(topDishes.map((d) => d.id));

  // Least ordered dishes prioritize available menu items, excluding top 5 when catalog has > 5 items
  const availableOrSold = allDishes.filter((d) => d.isAvailable || d.quantitySold > 0);
  const nonTopPool = availableOrSold.length > topDishes.length
    ? availableOrSold.filter((d) => !topIds.has(d.id))
    : availableOrSold;

  const leastDishes = [...nonTopPool]
    .sort((a, b) => a.quantitySold - b.quantitySold || a.revenue - b.revenue || a.name.localeCompare(b.name))
    .slice(0, 5);

  const avgSold = soldDishes.length > 0
    ? soldDishes.reduce((sum, d) => sum + d.quantitySold, 0) / soldDishes.length
    : 0;

  const promoCandidates = availableOrSold
    .filter((d) => d.isAvailable && !topIds.has(d.id) && (d.quantitySold === 0 || d.quantitySold < avgSold))
    .sort((a, b) => a.quantitySold - b.quantitySold || b.price - a.price)
    .slice(0, 4)
    .map((d) => ({
      ...d,
      reason:
        d.quantitySold === 0
          ? 'No orders recorded in this period — strong candidate for a featured combo or introductory discount.'
          : `Only ${d.quantitySold} unit${d.quantitySold === 1 ? '' : 's'} sold (below average ${avgSold.toFixed(1)}) — consider bundling or running a limited-time offer.`,
    }));

  const totalUnitsSold = soldDishes.reduce((sum, d) => sum + d.quantitySold, 0);

  return {
    topDishes,
    leastDishes,
    promoCandidates,
    summary: {
      catalogCount: menuItems.length,
      availableCount: menuItems.filter((m) => m.isAvailable !== false).length,
      orderedDishCount: soldDishes.length,
      totalUnitsSold,
      dietaryMix: dietaryCounts,
    },
  };
};

const buildOperationsAnalytics = (currentOrders, metrics) => {
  const eligibleOrders = currentOrders.filter((o) => !isExcludedOrder(o));

  const hourlyDistribution = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: formatHourLabel(hour),
    orders: 0,
    revenue: 0,
  }));

  // 7 days (Mon..Sun) x 24 hours matrix
  const matrixCounts = Array.from({ length: 7 }, () => Array(24).fill(0));
  const dayTotals = Array(7).fill(0);

  for (const order of eligibleOrders) {
    const dt = new Date(order.createdAt);
    const hour = dt.getHours();
    const jsDay = dt.getDay(); // 0=Sun..6=Sat
    const monFirstIndex = DAY_ORDER_MON_FIRST.indexOf(jsDay);

    hourlyDistribution[hour].orders += 1;
    hourlyDistribution[hour].revenue += Number(order.totalAmount) || 0;

    if (monFirstIndex >= 0) {
      matrixCounts[monFirstIndex][hour] += 1;
      dayTotals[monFirstIndex] += 1;
    }
  }

  const normalizedHourly = hourlyDistribution.map((h) => ({
    ...h,
    revenue: roundCurrency(h.revenue),
  }));

  const peakHours = [...normalizedHourly]
    .filter((h) => h.orders > 0)
    .sort((a, b) => b.orders - a.orders || b.revenue - a.revenue)
    .slice(0, 3);

  const heatmap = DAY_ORDER_MON_FIRST.map((jsDay, idx) => ({
    day: DAY_LABELS[jsDay],
    totalOrders: dayTotals[idx],
    hours: matrixCounts[idx],
  }));

  let busiestDay = null;
  if (eligibleOrders.length > 0) {
    const maxDayCount = Math.max(...dayTotals);
    const maxDayIdx = dayTotals.indexOf(maxDayCount);
    if (maxDayCount > 0 && maxDayIdx >= 0) {
      busiestDay = {
        day: DAY_LABELS[DAY_ORDER_MON_FIRST[maxDayIdx]],
        orders: maxDayCount,
      };
    }
  }

  const totalAll = metrics.totalAllOrders;
  const completionRate = totalAll > 0 ? Number(((metrics.completedOrders / totalAll) * 100).toFixed(1)) : 0;
  const cancellationRate = totalAll > 0 ? Number(((metrics.cancelledOrders / totalAll) * 100).toFixed(1)) : 0;

  return {
    hourlyDistribution: normalizedHourly,
    heatmap,
    peakHours,
    busiestDay,
    diningDistribution: [
      { name: 'Dine-in', value: metrics.dineInOrders },
      { name: 'Takeaway', value: metrics.takeawayOrders },
    ],
    statusStats: {
      totalAllOrders: metrics.totalAllOrders,
      completedOrders: metrics.completedOrders,
      activeOrders: metrics.activeOrders,
      cancelledOrders: metrics.cancelledOrders,
      completionRate,
      cancellationRate,
    },
  };
};

const getAnalyticsSummary = async (periodParam = '7d') => {
  const period = normalizePeriod(periodParam);
  const ranges = getDateRanges(period);

  const [currentOrders, previousOrders, menuItems] = await Promise.all([
    Order.find({
      createdAt: { $gte: ranges.currentStart, $lte: ranges.currentEnd },
    })
      .select('orderNumber tableNumber items subtotal discount tax totalAmount paymentMethod paymentStatus orderStatus notes customerName createdAt')
      .lean(),
    Order.find({
      createdAt: { $gte: ranges.previousStart, $lt: ranges.previousEnd },
    })
      .select('tableNumber totalAmount paymentMethod paymentStatus orderStatus notes customerName createdAt')
      .lean(),
    MenuItem.find({})
      .select('name categorySlug price type isAvailable isSpecial')
      .lean(),
  ]);

  const currentMetrics = aggregatePeriodMetrics(currentOrders);
  const previousMetrics = aggregatePeriodMetrics(previousOrders);
  const hasPreviousBaseline = previousMetrics.eligibleOrders > 0;

  const salesSeries = buildSalesSeries(currentOrders, previousOrders, ranges);
  const menuAnalytics = buildMenuAnalytics(currentOrders, menuItems);
  const operationsAnalytics = buildOperationsAnalytics(currentOrders, currentMetrics);

  return {
    meta: {
      period,
      periodLabel: ranges.label,
      previousPeriodLabel: ranges.previousLabel,
      startDate: ranges.currentStart.toISOString(),
      endDate: ranges.currentEnd.toISOString(),
      hasOrders: currentMetrics.totalAllOrders > 0,
      hasEligibleOrders: currentMetrics.eligibleOrders > 0,
      hasPreviousData: hasPreviousBaseline,
      generatedAt: new Date().toISOString(),
    },
    kpis: {
      totalRevenue: {
        value: currentMetrics.totalRevenue,
        ...computeGrowth(currentMetrics.totalRevenue, previousMetrics.totalRevenue, hasPreviousBaseline),
        paymentBreakdown: currentMetrics.paymentBreakdown,
      },
      totalOrders: {
        value: currentMetrics.eligibleOrders,
        totalIncludingCancelled: currentMetrics.totalAllOrders,
        cancelledCount: currentMetrics.cancelledOrders,
        ...computeGrowth(currentMetrics.eligibleOrders, previousMetrics.eligibleOrders, hasPreviousBaseline),
      },
      averageOrderValue: {
        value: currentMetrics.averageOrderValue,
        ...computeGrowth(currentMetrics.averageOrderValue, previousMetrics.averageOrderValue, hasPreviousBaseline),
      },
      dineInOrders: {
        value: currentMetrics.dineInOrders,
        takeawayCount: currentMetrics.takeawayOrders,
        ...computeGrowth(currentMetrics.dineInOrders, previousMetrics.dineInOrders, hasPreviousBaseline),
      },
    },
    salesAnalytics: {
      bucketType: ranges.bucketType,
      series: salesSeries,
      previousTotalRevenue: hasPreviousBaseline ? previousMetrics.totalRevenue : null,
      previousTotalOrders: hasPreviousBaseline ? previousMetrics.eligibleOrders : null,
    },
    menuAnalytics,
    operationsAnalytics,
  };
};

const buildGeminiPayload = (summary) => ({
  period: summary.meta.periodLabel,
  previousPeriod: summary.meta.previousPeriodLabel,
  hasPreviousPeriodBaseline: summary.meta.hasPreviousData,
  kpis: {
    totalRevenueINR: summary.kpis.totalRevenue.value,
    revenueGrowthPercent: summary.kpis.totalRevenue.growthPercent,
    paymentBreakdownINR: summary.kpis.totalRevenue.paymentBreakdown,
    eligibleOrders: summary.kpis.totalOrders.value,
    cancelledOrders: summary.kpis.totalOrders.cancelledCount,
    ordersGrowthPercent: summary.kpis.totalOrders.growthPercent,
    averageOrderValueINR: summary.kpis.averageOrderValue.value,
    dineInOrders: summary.kpis.dineInOrders.value,
    takeawayOrders: summary.kpis.dineInOrders.takeawayCount,
  },
  menu: {
    catalogCount: summary.menuAnalytics.summary.catalogCount,
    availableCount: summary.menuAnalytics.summary.availableCount,
    totalUnitsSold: summary.menuAnalytics.summary.totalUnitsSold,
    dietaryUnitsMix: summary.menuAnalytics.summary.dietaryMix,
    topDishes: summary.menuAnalytics.topDishes.map((d) => ({
      name: d.name,
      category: d.categorySlug,
      priceINR: d.price,
      quantitySold: d.quantitySold,
      revenueINR: d.revenue,
    })),
    leastDishes: summary.menuAnalytics.leastDishes.map((d) => ({
      name: d.name,
      category: d.categorySlug,
      priceINR: d.price,
      quantitySold: d.quantitySold,
      revenueINR: d.revenue,
    })),
  },
  operations: {
    peakHours: summary.operationsAnalytics.peakHours.map((h) => ({
      hour: h.label,
      orders: h.orders,
      revenueINR: h.revenue,
    })),
    busiestDay: summary.operationsAnalytics.busiestDay,
    statusStats: summary.operationsAnalytics.statusStats,
  },
});

const generateBusinessInsights = async (periodParam = '7d') => {
  const summary = await getAnalyticsSummary(periodParam);

  if (!summary.meta.hasOrders) {
    return {
      period: summary.meta.period,
      periodLabel: summary.meta.periodLabel,
      hasEnoughData: false,
      executiveSummary: `No orders were recorded during ${summary.meta.periodLabel.toLowerCase()}, so AI recommendations cannot be generated yet.`,
      recommendations: [],
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      generatedAt: new Date().toISOString(),
    };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim() || apiKey.includes('your_gemini_api_key')) {
    throw new AnalyticsServiceError(
      'GEMINI_NOT_CONFIGURED',
      503,
      'Gemini AI is not configured on the server (missing or placeholder GEMINI_API_KEY). Regular analytics remain available.'
    );
  }

  const modelName = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const aggregatedStats = buildGeminiPayload(summary);

  const systemInstruction = [
    'You are an expert restaurant business advisor for RESTOSMART (currency: INR / ₹).',
    'Analyze ONLY the provided aggregated restaurant statistics.',
    'STRICT RULE: Never invent, estimate, or extrapolate revenue totals, order counts, dish quantities, or percentages not explicitly present in the input JSON.',
    'If previous-period baseline is false or a metric is zero, acknowledge it honestly rather than inventing comparisons.',
    'Provide concise, practical, manager-ready recommendations tailored to these exact figures.',
  ].join(' ');

  const prompt = `Analyze these aggregated restaurant metrics for "${summary.meta.periodLabel}" and return 5 structured recommendations (covering Revenue Opportunities, Menu Strategy, Staff Management, Promotional Strategy, and Operational Improvements where relevant to the data):\n\n${JSON.stringify(aggregatedStats, null, 2)}`;

  const ai = new GoogleGenAI({ apiKey: apiKey.trim() });

  let response;
  try {
    response = await ai.models.generateContent({
      model: modelName,
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0.3,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: {
              type: Type.STRING,
              description: 'A 1-2 sentence factual overview grounded strictly in the provided metrics.',
            },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: {
                    type: Type.STRING,
                    enum: INSIGHT_CATEGORIES,
                  },
                  title: {
                    type: Type.STRING,
                    description: 'Short, clear heading (3-7 words).',
                  },
                  observation: {
                    type: Type.STRING,
                    description: 'Specific observation citing actual numbers from the input data.',
                  },
                  recommendation: {
                    type: Type.STRING,
                    description: 'Concrete, actionable step the restaurant manager can take.',
                  },
                },
                required: ['category', 'title', 'observation', 'recommendation'],
              },
            },
          },
          required: ['executiveSummary', 'recommendations'],
        },
      },
    });
  } catch (err) {
    const rawMsg = err?.message || String(err);
    const status = err?.status || err?.statusCode;
    if (status === 429 || /quota|rate limit|resource_exhausted/i.test(rawMsg)) {
      throw new AnalyticsServiceError(
        'GEMINI_QUOTA_EXCEEDED',
        503,
        'Gemini AI quota or rate limit exceeded. Please try again later; regular analytics remain available.'
      );
    }
    if (status === 401 || status === 403 || /api key|permission|unauthorized/i.test(rawMsg)) {
      throw new AnalyticsServiceError(
        'GEMINI_AUTH_ERROR',
        503,
        'Gemini AI authentication failed. Please verify GEMINI_API_KEY on the server.'
      );
    }
    throw new AnalyticsServiceError(
      'GEMINI_UNAVAILABLE',
      503,
      'Unable to reach Gemini AI service right now. Regular analytics remain available.'
    );
  }

  let parsed;
  try {
    parsed = JSON.parse(response?.text || '{}');
  } catch {
    throw new AnalyticsServiceError(
      'GEMINI_INVALID_RESPONSE',
      502,
      'Gemini AI returned an unexpected response format. Please click Regenerate Insights to retry.'
    );
  }

  if (!parsed || !Array.isArray(parsed.recommendations) || parsed.recommendations.length === 0) {
    throw new AnalyticsServiceError(
      'GEMINI_EMPTY_RESPONSE',
      502,
      'Gemini AI did not return structured recommendations. Please try regenerating.'
    );
  }

  const sanitizedRecommendations = parsed.recommendations
    .filter((rec) => rec && rec.title && rec.observation && rec.recommendation)
    .slice(0, 6)
    .map((rec) => ({
      category: INSIGHT_CATEGORIES.includes(rec.category) ? rec.category : 'Operational Improvements',
      title: String(rec.title).trim(),
      observation: String(rec.observation).trim(),
      recommendation: String(rec.recommendation).trim(),
    }));

  return {
    period: summary.meta.period,
    periodLabel: summary.meta.periodLabel,
    hasEnoughData: true,
    executiveSummary: String(parsed.executiveSummary || '').trim(),
    recommendations: sanitizedRecommendations,
    model: modelName,
    generatedAt: new Date().toISOString(),
  };
};

module.exports = {
  AnalyticsServiceError,
  VALID_PERIODS,
  normalizePeriod,
  getDateRanges,
  isExcludedOrder,
  isTakeawayOrder,
  computeGrowth,
  aggregatePeriodMetrics,
  buildSalesSeries,
  buildMenuAnalytics,
  buildOperationsAnalytics,
  getAnalyticsSummary,
  generateBusinessInsights,
};
