import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { assistantController } from '../controllers/assistantController.js';

export const assistantRouter = Router();

const assistantLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'ASSISTANT_RATE_LIMIT',
      message: 'Too many AI assistant requests. Please wait a moment or use the structured planner.',
    },
  },
});

assistantRouter.post('/assistant', assistantLimiter, assistantController.query);
