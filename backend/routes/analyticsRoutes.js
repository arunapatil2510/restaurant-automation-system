const express = require('express');
const adminAuth = require('../middleware/adminAuth');
const {
  AnalyticsServiceError,
  getAnalyticsSummary,
  generateBusinessInsights,
} = require('../services/analyticsService');

const router = express.Router();

// Protect all analytics endpoints with admin authentication
router.use(adminAuth);

/**
 * @route   GET /api/analytics/summary
 * @desc    Compute restaurant KPIs, sales trends, menu performance, and operations metrics
 * @access  Private (Admin)
 */
router.get('/summary', async (req, res) => {
  try {
    const period = req.query.period || '7d';
    const summary = await getAnalyticsSummary(period);

    return res.status(200).json({
      success: true,
      data: summary,
    });
  } catch (error) {
    if (error instanceof AnalyticsServiceError) {
      return res.status(error.statusCode).json({
        success: false,
        code: error.code,
        data: null,
        message: error.message,
      });
    }

    console.error('Error generating analytics summary:', error.message);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to compute restaurant analytics summary.',
    });
  }
});

/**
 * @route   POST /api/analytics/insights
 * @desc    Generate Gemini AI business recommendations from aggregated statistics (no PII)
 * @access  Private (Admin)
 */
router.post('/insights', async (req, res) => {
  try {
    const period = req.body?.period || req.query.period || '7d';
    const insights = await generateBusinessInsights(period);

    return res.status(200).json({
      success: true,
      data: insights,
    });
  } catch (error) {
    if (error instanceof AnalyticsServiceError) {
      return res.status(error.statusCode).json({
        success: false,
        code: error.code,
        data: null,
        message: error.message,
      });
    }

    console.error('Error generating AI business insights:', error.message);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to generate AI business insights.',
    });
  }
});

module.exports = router;
