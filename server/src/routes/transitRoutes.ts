import { Router } from 'express';
import { transitController } from '../controllers/transitController.js';

export const transitRouter = Router();

transitRouter.get('/stops', transitController.listStops);
transitRouter.get('/stops/nearby', transitController.findNearbyStops);
transitRouter.get('/modes', transitController.listModes);
transitRouter.get('/datasets', transitController.getDatasetMetadata);
