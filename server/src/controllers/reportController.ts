import { NextFunction, Request, Response } from 'express';
import { reportRepository } from '../repositories/reportRepository.js';
import { transitRepository } from '../repositories/transitRepository.js';
import { createReportSchema, moderateReportSchema, uuidSchema } from '../schemas/transitSchemas.js';
import { geminiService } from '../services/geminiService.js';
import { NotFoundError } from '../utils/errors.js';

export const reportController = {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createReportSchema.parse(req.body);

      if (parsed.modeId) {
        const mode = await transitRepository.getModeById(parsed.modeId);
        if (!mode) throw new NotFoundError('Selected transport mode not found');
      }
      if (parsed.stopId) {
        const stop = await transitRepository.getStopById(parsed.stopId);
        if (!stop) throw new NotFoundError('Selected stop not found');
      }

      // Duplicate detection within 4 hours on same stop/mode/category
      const duplicate = await reportRepository.findDuplicateActiveReport({
        category: parsed.category,
        modeId: parsed.modeId,
        stopId: parsed.stopId,
      });

      if (duplicate) {
        const updated = await reportRepository.incrementReportCount(duplicate.id);
        res.status(200).json({
          success: true,
          data: {
            report: updated,
            aggregated: true,
            notice:
              'A similar recent unverified report exists; your observation incremented its report count. All community reports remain unverified until moderated.',
          },
        });
        return;
      }

      let aiSuggestedCategory: string | null = null;
      if (parsed.useAiClassification) {
        const classification = await geminiService.classifyDisruptionReport(parsed.description);
        aiSuggestedCategory = classification?.category ?? null;
      }

      // Reports expire automatically after 24 hours unless extended/moderated
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      const report = await reportRepository.create({
        userId: req.user?.userId ?? null,
        category: parsed.category,
        description: parsed.description,
        modeId: parsed.modeId,
        stopId: parsed.stopId,
        latitude: parsed.latitude,
        longitude: parsed.longitude,
        aiSuggestedCategory,
        expiresAt,
      });

      res.status(201).json({
        success: true,
        data: {
          report,
          aggregated: false,
          notice:
            'Report submitted as unverified. Unverified community reports do not automatically block transit routes.',
        },
      });
    } catch (err) {
      next(err);
    }
  },

  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const reports = await reportRepository.listActive({ status, category });

      res.json({
        success: true,
        data: { reports },
      });
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = uuidSchema.parse(req.params.id);
      const report = await reportRepository.getById(id);
      if (!report) {
        throw new NotFoundError('Disruption report not found');
      }

      res.json({
        success: true,
        data: { report },
      });
    } catch (err) {
      next(err);
    }
  },

  async moderate(req: Request, res: Response, next: NextFunction) {
    try {
      const id = uuidSchema.parse(req.params.id);
      const body = moderateReportSchema.parse(req.body);

      const updated = await reportRepository.moderate(id, {
        status: body.status,
        moderatorId: req.user?.userId ?? null,
        moderationNotes: body.moderationNotes,
      });

      if (!updated) {
        throw new NotFoundError('Disruption report not found');
      }

      res.json({
        success: true,
        data: { report: updated },
      });
    } catch (err) {
      next(err);
    }
  },
};
