import { NextFunction, Request, Response } from 'express';
import { journeyRepository } from '../repositories/journeyRepository.js';
import { transitRepository } from '../repositories/transitRepository.js';
import { endJourneySchema, startJourneySchema, uuidSchema } from '../schemas/transitSchemas.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors.js';

function assertJourneyAccess(
  journey: { userId: string | null; sessionToken: string | null },
  req: Request
): void {
  if (req.user?.role === 'admin') return;

  if (journey.userId) {
    if (!req.user || req.user.userId !== journey.userId) {
      throw new ForbiddenError('You do not have access to this journey record');
    }
    return;
  }

  if (journey.sessionToken && req.sessionToken && journey.sessionToken === req.sessionToken) {
    return;
  }

  // If neither user nor session token matches an owned anonymous journey
  if (journey.sessionToken) {
    throw new ForbiddenError('Session mismatch for this journey record');
  }
}

export const journeyController = {
  async start(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = startJourneySchema.parse(req.body);
      const [origin, dest] = await Promise.all([
        transitRepository.getStopById(parsed.originStopId),
        transitRepository.getStopById(parsed.destinationStopId),
      ]);
      if (!origin || !dest) {
        throw new NotFoundError('Origin or destination stop not found');
      }

      const sessionToken = req.sessionToken || parsed.sessionToken || null;
      if (!req.user && !sessionToken) {
        throw new BadRequestError('A user account or session token is required to track a journey');
      }

      const journey = await journeyRepository.create({
        userId: req.user?.userId ?? null,
        sessionToken,
        originStopId: parsed.originStopId,
        destinationStopId: parsed.destinationStopId,
        originLabel: parsed.originLabel,
        destinationLabel: parsed.destinationLabel,
        constraints: parsed.constraints,
        selectedRoute: parsed.selectedRoute,
        routeCategory: parsed.routeCategory,
        estimatedDurationMinutes: parsed.estimatedDurationMinutes,
        estimatedFarePkr: parsed.estimatedFarePkr,
      });

      res.status(201).json({
        success: true,
        data: { journey },
      });
    } catch (err) {
      next(err);
    }
  },

  async end(req: Request, res: Response, next: NextFunction) {
    try {
      const id = uuidSchema.parse(req.params.id);
      const body = endJourneySchema.parse(req.body ?? {});

      const existing = await journeyRepository.findById(id);
      if (!existing) {
        throw new NotFoundError('Journey not found');
      }
      assertJourneyAccess(existing, req);

      if (existing.journeyStatus !== 'in_progress') {
        throw new BadRequestError(`Journey is already ${existing.journeyStatus}`);
      }

      const elapsedMinutes = Math.max(
        0,
        Math.round((Date.now() - Date.parse(existing.startedAt)) / 60_000)
      );

      const updated = await journeyRepository.completeJourney(id, {
        status: body.status,
        actualDurationMinutes: body.actualDurationMinutes ?? elapsedMinutes,
      });

      res.json({
        success: true,
        data: { journey: updated },
      });
    } catch (err) {
      next(err);
    }
  },

  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const journeys = await journeyRepository.listForOwner({
        userId: req.user?.userId ?? null,
        sessionToken: req.sessionToken ?? null,
      });

      res.json({
        success: true,
        data: { journeys },
      });
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = uuidSchema.parse(req.params.id);
      const journey = await journeyRepository.findById(id);
      if (!journey) {
        throw new NotFoundError('Journey not found');
      }
      assertJourneyAccess(journey, req);

      res.json({
        success: true,
        data: { journey },
      });
    } catch (err) {
      next(err);
    }
  },
};
