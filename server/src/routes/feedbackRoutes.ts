import { Router } from 'express';
import { feedbackController } from '../controllers/feedbackController.js';

export const feedbackRouter = Router();

feedbackRouter.post('/feedback', feedbackController.create);
feedbackRouter.get('/feedback', feedbackController.listRecent);
