import { NextFunction, Request, Response } from 'express';
import { feedbackRepository } from '../repositories/feedbackRepository.js';
import { transitRepository } from '../repositories/transitRepository.js';
import { feedbackSchema } from '../schemas/transitSchemas.js';
import { NotFoundError } from '../utils/errors.js';

export const feedbackController = {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = feedbackSchema.parse(req.body);
      const mode = await transitRepository.getModeById(parsed.modeId);
      if (!mode) {
        throw new NotFoundError('Selected transport mode not found');
      }

      const feedback = await feedbackRepository.create({
        journeyId: parsed.journeyId,
        userId: req.user?.userId ?? null,
        connectionId: parsed.connectionId,
        modeId: parsed.modeId,
        estimatedFarePkr: parsed.estimatedFarePkr,
        actualFarePkr: parsed.actualFarePkr,
        estimatedDurationMinutes: parsed.estimatedDurationMinutes,
        actualDurationMinutes: parsed.actualDurationMinutes,
        comments: parsed.comments,
      });

      res.status(201).json({
        success: true,
        data: {
          feedback,
          notice:
            'Thank you. User observations are stored separately from verified transit schedules and are never automatically treated as official data.',
        },
      });
    } catch (err) {
      next(err);
    }
  },

  async listRecent(_req: Request, res: Response, next: NextFunction) {
    try {
      const observations = await feedbackRepository.listRecent(20);
      res.json({
        success: true,
        data: { observations },
      });
    } catch (err) {
      next(err);
    }
  },
};
