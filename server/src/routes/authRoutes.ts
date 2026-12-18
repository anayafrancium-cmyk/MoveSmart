import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authController } from '../controllers/authController.js';

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'AUTH_RATE_LIMIT',
      message: 'Too many authentication attempts. Please try again later.',
    },
  },
});

authRouter.post('/auth/register', authLimiter, authController.register);
authRouter.post('/auth/login', authLimiter, authController.login);
authRouter.post('/auth/logout', authController.logout);
authRouter.get('/auth/me', authController.me);
