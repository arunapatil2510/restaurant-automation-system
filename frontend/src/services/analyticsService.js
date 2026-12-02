import api from './api';

/**
 * Fetch aggregated restaurant analytics summary for a selected date range.
 * @param {'today' | '7d' | '30d'} period
 */
export const getAnalyticsSummary = async (period = '7d') => {
  const response = await api.get('/analytics/summary', {
    params: { period },
  });

  if (response.data && response.data.success && response.data.data) {
    return response.data.data;
  }

  throw new Error(response.data?.message || 'Invalid response received from analytics API.');
};

/**
 * Request Gemini AI business recommendations for the given period.
 * Uses an extended per-request timeout without altering the shared Axios instance.
 * @param {'today' | '7d' | '30d'} period
 */
export const generateAiInsights = async (period = '7d') => {
  const response = await api.post(
    '/analytics/insights',
    { period },
    { timeout: 30000 }
  );

  if (response.data && response.data.success && response.data.data) {
    return response.data.data;
  }

  throw new Error(response.data?.message || 'Invalid response received from AI insights API.');
};
