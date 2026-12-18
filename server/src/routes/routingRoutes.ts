import { Router } from 'express';
import { routingController } from '../controllers/routingController.js';

export const routingRouter = Router();

routingRouter.post('/routes', routingController.calculateRoutes);
