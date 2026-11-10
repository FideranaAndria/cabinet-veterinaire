import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/async-handler.js';
import {
  createStaffProfile,
  deleteStaff,
  listStaffProfiles,
  updateStaffProfile,
} from './staff.controller.js';

const idSchema = z.object({ id: z.coerce.number().int().positive() });

const nullableText = (max) => z.preprocess((v) => v === '' ? null : v, z.string().trim().max(max).nullable().optional());

const staffFields = {
  user_id: z.coerce.number().int().positive(),
  staff_number: z.string().trim().min(1).max(40),
  staff_type: z.enum(['VETERINARIAN', 'VET_ASSISTANT', 'ASV', 'ADMINISTRATIVE', 'LABORATORY']),
  specialty: nullableText(180),
  qualification: nullableText(255),
  phone: nullableText(40),
  hired_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  status: z.enum(['active', 'inactive']).optional().default('active'),
  notes: nullableText(5000),
};

const createSchema = z.object(staffFields).strict();
const updateSchema = z.object(Object.fromEntries(Object.entries(staffFields).map(([k, v]) => [k, v.optional()]))).strict().refine((data) => Object.keys(data).length > 0);

const listSchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  staff_type: z.enum(['VETERINARIAN', 'VET_ASSISTANT', 'ASV', 'ADMINISTRATIVE', 'LABORATORY']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
}).strict();

export const staffRouter = Router();

staffRouter.use(authenticate);

// Liste (via listStaffProfiles)
staffRouter.get('/', requirePermission('staff.read'), validate(listSchema, 'query'), asyncHandler(listStaffProfiles));

// Création (via createStaffProfile)
staffRouter.post('/', requirePermission('staff.write'), validate(createSchema), asyncHandler(createStaffProfile));

// Mise à jour (via updateStaffProfile)
staffRouter.put('/:id', requirePermission('staff.write'), validate(idSchema, 'params'), validate(updateSchema), asyncHandler(updateStaffProfile));

// Suppression (via deleteStaff)
staffRouter.delete('/:id', requirePermission('staff.write'), validate(idSchema, 'params'), asyncHandler(deleteStaff));