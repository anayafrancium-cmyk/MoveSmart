import { transitRepository } from '../repositories/transitRepository.js';
import { reportRepository } from '../repositories/reportRepository.js';
import { RouteComputationResult, RouteConstraints } from '../types/transit.js';
import { NotFoundError } from '../utils/errors.js';
import { computeRoutes } from './routingEngine.js';

export const routingService = {
  async planJourney(constraints: RouteConstraints): Promise<RouteComputationResult> {
    const [stops, edges, activeReports] = await Promise.all([
      transitRepository.getAllActiveStops(),
      transitRepository.getActiveConnections(),
      reportRepository.listActive(),
    ]);

    try {
      return computeRoutes(stops, edges, activeReports, constraints);
    } catch (err) {
      if (err instanceof Error) {
        if (err.message.startsWith('ORIGIN_NOT_FOUND:')) {
          throw new NotFoundError('Selected origin stop was not found or is inactive', 'ORIGIN_STOP_NOT_FOUND');
        }
        if (err.message.startsWith('DESTINATION_NOT_FOUND:')) {
          throw new NotFoundError(
            'Selected destination stop was not found or is inactive',
            'DESTINATION_STOP_NOT_FOUND'
          );
        }
      }
      throw err;
    }
  },
};
