import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  RefreshCw,
  AlertCircle,
  BarChart3,
  UtensilsCrossed,
  Activity,
  Info,
} from 'lucide-react';
import { getAnalyticsSummary, generateAiInsights } from '../../services/analyticsService';
import { InsightsKpiGrid } from '../../components/admin/insights/InsightsKpiGrid';
import { SalesAnalyticsTab } from '../../components/admin/insights/SalesAnalyticsTab';
import { MenuAnalyticsTab } from '../../components/admin/insights/MenuAnalyticsTab';
import { OperationsAnalyticsTab } from '../../components/admin/insights/OperationsAnalyticsTab';
import { AIAdvisorSection } from '../../components/admin/insights/AIAdvisorSection';
import '../../styles/aiInsights.css';

const DATE_FILTERS = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
];

const ANALYTICS_TABS = [
  { id: 'sales', label: 'Sales Analytics', icon: <BarChart3 size={16} /> },
  { id: 'menu', label: 'Menu Analytics', icon: <UtensilsCrossed size={16} /> },
  { id: 'operations', label: 'Operations Analytics', icon: <Activity size={16} /> },
];

export const AdminAIInsightsPage = () => {
  const [period, setPeriod] = useState('7d');
  const [activeTab, setActiveTab] = useState('sales');

  const [summary, setSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [summaryError, setSummaryError] = useState(null);

  const [insights, setInsights] = useState(null);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [insightsError, setInsightsError] = useState(null);

  const fetchSummary = useCallback(async (selectedPeriod) => {
    setLoadingSummary(true);
    setSummaryError(null);
    try {
      const data = await getAnalyticsSummary(selectedPeriod);
      setSummary(data);
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Unable to load restaurant analytics from the backend server.';
      setSummaryError(msg);
    } finally {
      setLoadingSummary(false);
    }
  }, []);

  useEffect(() => {
    // Reset prior AI insights when period changes so recommendations stay aligned with active filter
    setInsights(null);
    setInsightsError(null);
    fetchSummary(period);
  }, [period, fetchSummary]);

  const handleGenerateInsights = async () => {
    setLoadingInsights(true);
    setInsightsError(null);
    try {
      const result = await generateAiInsights(period);
      setInsights(result);
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Gemini AI insights are currently unavailable. Regular analytics continue working normally.';
      setInsightsError(msg);
    } finally {
      setLoadingInsights(false);
    }
  };

  const activePeriodLabel =
    summary?.meta?.periodLabel ||
    DATE_FILTERS.find((f) => f.id === period)?.label ||
    'Last 7 Days';

  return (
    <div className="admin-page-container bi-page">
      {/* 1. Dashboard Header & Date Filters */}
      <header className="bi-header-row">
        <div className="bi-title-group">
          <h1 className="bi-page-title">Business Intelligence</h1>
          <p className="bi-page-subtitle">Your restaurant, in numbers.</p>
        </div>

        <div className="bi-header-controls">
          <div className="bi-date-pills" role="group" aria-label="Date range filter">
            {DATE_FILTERS.map((filter) => (
              <button
                key={filter.id}
                type="button"
                className={`bi-date-pill ${period === filter.id ? 'active' : ''}`}
                onClick={() => setPeriod(filter.id)}
                disabled={loadingSummary}
              >
                {filter.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="bi-refresh-btn"
            onClick={() => fetchSummary(period)}
            disabled={loadingSummary}
            title="Refresh analytics data"
          >
            <RefreshCw size={14} className={loadingSummary ? 'bi-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      {/* 2. Dark-Green Gradient Welcome Banner */}
      <section className="bi-welcome-banner" aria-label="AI Insights Welcome">
        <div className="bi-banner-pattern" />
        <Sparkles size={130} className="bi-banner-illustration" aria-hidden="true" />

        <div className="bi-banner-content">
          <span className="bi-gemini-badge">
            <Sparkles size={13} />
            Powered by Gemini AI
          </span>
          <h2 className="bi-banner-title">Smarter decisions. Better business.</h2>
          <p className="bi-banner-subtitle">
            Discover sales patterns, customer preferences and new opportunities.
          </p>
        </div>

        <div className="bi-banner-actions">
          <button
            type="button"
            className="bi-generate-btn"
            onClick={handleGenerateInsights}
            disabled={loadingInsights || loadingSummary || Boolean(summaryError)}
          >
            <Sparkles size={17} />
            <span>
              {loadingInsights
                ? 'Generating Insights...'
                : insights
                ? 'Regenerate Insights'
                : 'Generate AI Insights'}
            </span>
          </button>
          <span className="bi-banner-meta">Analyzing: {activePeriodLabel}</span>
        </div>
      </section>

      {/* 3. Backend Connection / API Error Banner */}
      {summaryError && (
        <div className="api-error-banner" role="alert">
          <AlertCircle size={18} />
          <span style={{ flex: 1 }}>{summaryError}</span>
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => fetchSummary(period)}
          >
            Retry
          </button>
        </div>
      )}

      {/* 4. Loading Skeleton */}
      {loadingSummary && (
        <div className="bi-skeleton-grid" aria-label="Loading analytics">
          <div className="bi-skeleton-card" />
          <div className="bi-skeleton-card" />
          <div className="bi-skeleton-card" />
          <div className="bi-skeleton-card" />
        </div>
      )}

      {/* 5. Main Analytics Content */}
      {!loadingSummary && summary && (
        <>
          {!summary.meta?.hasOrders && (
            <div className="bi-notice-banner info">
              <Info size={18} />
              <span>
                No orders were recorded during <strong>{activePeriodLabel}</strong>. Try switching to
                a wider date range or check back once new customer orders arrive.
              </span>
            </div>
          )}

          {summary.meta?.hasOrders && !summary.meta?.hasPreviousData && (
            <div className="bi-notice-banner warning">
              <Info size={18} />
              <span>
                Historical data for <strong>{summary.meta.previousPeriodLabel}</strong> is not
                available yet, so period-over-period growth percentages are hidden to avoid
                misleading comparisons.
              </span>
            </div>
          )}

          <InsightsKpiGrid
            kpis={summary.kpis}
            previousLabel={summary.meta?.previousPeriodLabel || 'prior period'}
          />

          {/* 6. Three-Tab Interactive Analytics */}
          <section className="bi-tabs-shell" aria-label="Interactive Analytics">
            <div className="bi-tabs-bar">
              <div className="bi-tab-buttons" role="tablist">
                {ANALYTICS_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    className={`bi-tab-btn ${activeTab === tab.id ? 'active' : ''}`}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                ))}
              </div>
              <span className="bi-tab-meta">
                Showing {activePeriodLabel}
              </span>
            </div>

            <div className="bi-tab-panel" role="tabpanel">
              {activeTab === 'sales' && (
                <SalesAnalyticsTab
                  salesAnalytics={summary.salesAnalytics}
                  meta={summary.meta}
                  kpis={summary.kpis}
                />
              )}
              {activeTab === 'menu' && (
                <MenuAnalyticsTab
                  menuAnalytics={summary.menuAnalytics}
                  meta={summary.meta}
                />
              )}
              {activeTab === 'operations' && (
                <OperationsAnalyticsTab
                  operationsAnalytics={summary.operationsAnalytics}
                  meta={summary.meta}
                />
              )}
            </div>
          </section>

          {/* 7. AI Business Advisor */}
          <AIAdvisorSection
            insights={insights}
            loading={loadingInsights}
            error={insightsError}
            hasOrders={Boolean(summary.meta?.hasOrders)}
            periodLabel={activePeriodLabel}
            onGenerate={handleGenerateInsights}
          />
        </>
      )}
    </div>
  );
};
