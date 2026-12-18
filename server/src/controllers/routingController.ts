import { NextFunction, Request, Response } from 'express';
import { routeRequestSchema } from '../schemas/transitSchemas.js';
import { routingService } from '../services/routingService.js';

export const routingController = {
  async calculateRoutes(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = routeRequestSchema.parse(req.body);
      const result = await routingService.planJourney(parsed);

      res.json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  },
};
