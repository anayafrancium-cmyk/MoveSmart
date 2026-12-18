import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { reportController } from '../controllers/reportController.js';
import { requireAdmin } from '../middleware/auth.js';

export const reportRouter = Router();

const reportSubmissionLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'REPORT_RATE_LIMIT',
      message: 'Too many disruption reports submitted recently. Please try again later.',
    },
  },
});

reportRouter.post('/reports', reportSubmissionLimiter, reportController.create);
reportRouter.get('/reports', reportController.list);
reportRouter.get('/reports/:id', reportController.getById);
reportRouter.patch('/reports/:id/moderate', requireAdmin, reportController.moderate);
