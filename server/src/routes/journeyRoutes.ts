import { Router } from 'express';
import { journeyController } from '../controllers/journeyController.js';

export const journeyRouter = Router();

journeyRouter.post('/journeys/start', journeyController.start);
journeyRouter.post('/journeys/:id/end', journeyController.end);
journeyRouter.get('/journeys', journeyController.list);
journeyRouter.get('/journeys/:id', journeyController.getById);
