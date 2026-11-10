import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { listAuditLogs } from './audit.controller.js';

const listSchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
}).strict();

export const auditRouter = Router();

auditRouter.use(authenticate);

auditRouter.get(
  '/',
  requirePermission('audit.read'),
  validate(listSchema, 'query'),
  asyncHandler(listAuditLogs),
);