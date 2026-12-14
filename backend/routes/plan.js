import { Router } from 'express';
import { validateFinanceInputs } from '../services/finance.js';
import { calculatePlanData } from '../services/plan-calculation.js';
import { sendError, sendSuccess } from '../utils/responses.js';

const router = Router();

router.post('/plan/calculate', async (req, res) => {
  const inputs = req.body;

  if (!inputs || typeof inputs !== 'object' || Array.isArray(inputs)) {
    return sendError(
      res,
      400,
      'Invalid Request Body',
      'Request payload must be a JSON object containing planning parameters.',
      { body: 'JSON object payload expected.' }
    );
  }

  const validation = validateFinanceInputs(inputs);
  if (!validation.isValid) {
    return sendError(
      res,
      400,
      'Validation Error',
      'One or more planning inputs failed validation.',
      validation.errors
    );
  }

  try {
    return sendSuccess(res, await calculatePlanData(inputs));
  } catch {
    return sendError(
      res,
      500,
      'Calculation Error',
      'An unexpected error occurred while calculating the financial plan.'
    );
  }
});

export default router;
