import { NextFunction, Request, Response } from 'express';
import { transitRepository } from '../repositories/transitRepository.js';
import { nearbyStopsQuerySchema, stopsQuerySchema } from '../schemas/transitSchemas.js';
import { haversineDistanceKm } from '../services/stopMatcher.js';

export const transitController = {
  async listStops(req: Request, res: Response, next: NextFunction) {
    try {
      const query = stopsQuerySchema.parse(req.query);
      const result = await transitRepository.getActiveStops(query);

      res.json({
        success: true,
        data: {
          stops: result.stops,
          pagination: {
            page: query.page,
            limit: query.limit,
            total: result.total,
            totalPages: Math.ceil(result.total / query.limit),
          },
          dataProvenance: {
            status: 'demonstration',
            disclaimer:
              'Stop coordinates and metadata belong to the MoveSmart Lahore demonstration dataset and are not official agency feeds.',
          },
        },
      });
    } catch (err) {
      next(err);
    }
  },

  async findNearbyStops(req: Request, res: Response, next: NextFunction) {
    try {
      const { lat, lng, limit } = nearbyStopsQuerySchema.parse(req.query);
      const allStops = await transitRepository.getAllActiveStops();

      const ranked = allStops
        .map((stop) => ({
          stop,
          straightLineDistanceKm: haversineDistanceKm(lat, lng, stop.latitude, stop.longitude),
        }))
        .sort((a, b) => a.straightLineDistanceKm - b.straightLineDistanceKm)
        .slice(0, limit);

      res.json({
        success: true,
        data: {
          nearbyStops: ranked,
          proximityDisclaimer:
            'Proximity uses straight-line geographic distance (Haversine) from stored stop coordinates and does not guarantee pedestrian walkways or street crossings.',
        },
      });
    } catch (err) {
      next(err);
    }
  },

  async listModes(_req: Request, res: Response, next: NextFunction) {
    try {
      const modes = await transitRepository.getActiveModes();
      res.json({
        success: true,
        data: { modes },
      });
    } catch (err) {
      next(err);
    }
  },

  async getDatasetMetadata(_req: Request, res: Response, next: NextFunction) {
    try {
      const metadata = await transitRepository.getDatasetMetadata();
      res.json({
        success: true,
        data: { datasets: metadata },
      });
    } catch (err) {
      next(err);
    }
  },
};
