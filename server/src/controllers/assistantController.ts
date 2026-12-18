import { NextFunction, Request, Response } from 'express';
import { assistantRequestSchema } from '../schemas/transitSchemas.js';
import { handleAssistantQuery } from '../services/assistantService.js';

export const assistantController = {
  async query(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = assistantRequestSchema.parse(req.body);
      const result = await handleAssistantQuery({
        message: parsed.message,
        clarificationContext: parsed.clarificationContext,
      });

      res.json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  },
};
