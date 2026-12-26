import { Router } from 'express';
import { checkMlServiceHealth } from '../services/forecasting.js';
import { featureFlags } from '../config/features.js';

const router = Router();
const startTime = Date.now();

/**
 * GET /api/health
 * Returns service health status, uptime, and available capability flags.
 */
router.get('/health', async (req, res) => {
  const uptimeSeconds = (Date.now() - startTime) / 1000;
  const mlHealth = await checkMlServiceHealth();

  res.status(200).json({
    status: 'ok',
    service: 'future-cost-planner-api',
    version: '0.1.0',
    timestamp: new Date().toISOString(),
    uptime: Number(uptimeSeconds.toFixed(2)),
    environment: process.env.NODE_ENV || 'development',
    capabilities: {
      deterministicCalculations: true,
      scenariosEvaluation: true,
      trajectoryModeling: true,
      pythonForecasting: mlHealth.isOnline ? 'online' : 'fallback_active',
      verifiedHousingForecast: mlHealth.data?.forecast_readiness?.housing?.ready === true,
      releaseFlags: featureFlags(),
    },
    mlService: {
      isOnline: mlHealth.isOnline,
      forecastReadiness: mlHealth.data?.forecast_readiness || null,
      url: process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000',
    },
  });
});

export default router;
