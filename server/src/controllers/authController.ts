import { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { authRepository } from '../repositories/authRepository.js';
import { loginSchema, registerSchema } from '../schemas/transitSchemas.js';
import { clearAuthCookie, setAuthCookie, signAuthToken } from '../middleware/auth.js';
import { ConflictError, UnauthorizedError } from '../utils/errors.js';

export const authController = {
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = registerSchema.parse(req.body);
      const existing = await authRepository.findByEmail(parsed.email);
      if (existing) {
        throw new ConflictError('An account with this email already exists', 'EMAIL_EXISTS');
      }

      const passwordHash = await bcrypt.hash(parsed.password, 10);
      const user = await authRepository.createUser({
        name: parsed.name,
        email: parsed.email,
        passwordHash,
        role: 'commuter',
      });

      const token = signAuthToken({
        userId: user.id,
        email: user.email,
        role: user.role,
      });
      setAuthCookie(res, token);

      res.status(201).json({
        success: true,
        data: { user },
      });
    } catch (err) {
      next(err);
    }
  },

  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = loginSchema.parse(req.body);
      const user = await authRepository.findByEmail(parsed.email);
      if (!user) {
        throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
      }

      const valid = await bcrypt.compare(parsed.password, user.passwordHash);
      if (!valid) {
        throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
      }

      const token = signAuthToken({
        userId: user.id,
        email: user.email,
        role: user.role,
      });
      setAuthCookie(res, token);

      res.json({
        success: true,
        data: {
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            createdAt: user.createdAt,
          },
        },
      });
    } catch (err) {
      next(err);
    }
  },

  async logout(_req: Request, res: Response) {
    clearAuthCookie(res);
    res.json({
      success: true,
      data: { message: 'Signed out successfully' },
    });
  },

  async me(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        res.json({ success: true, data: { user: null } });
        return;
      }
      const user = await authRepository.findById(req.user.userId);
      res.json({ success: true, data: { user } });
    } catch (err) {
      next(err);
    }
  },
};
