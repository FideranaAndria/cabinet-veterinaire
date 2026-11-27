import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { malagasyPhoneSchema } from '../../utils/malagasy-phone.js';
import {
  createStaffProfile,
  deleteStaff,
  listEligibleStaffUsers,
  listStaffProfiles,
  updateStaffProfile,
} from './staff.controller.js';

const idSchema = z.object({ id: z.coerce.number().int().positive() });

const nullableText = (max) => z.preprocess((v) => v === '' ? null : v, z.string().trim().max(max).nullable().optional());

const profileFields = {
  staff_number: z.string().trim().min(1).max(40),
  staff_type: z.enum(['VETERINARIAN', 'VET_ASSISTANT', 'ASV', 'ADMINISTRATIVE', 'LABORATORY']),
  specialty: nullableText(180),
  qualification: nullableText(255),
  phone: malagasyPhoneSchema,
  hired_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  status: z.enum(['active', 'inactive']).optional().default('active'),
  notes: nullableText(5000),
};

const emailSchema = z.string().trim().email().max(254).transform((value) => value.toLowerCase());
const passwordSchema = z.string().min(12).max(72).refine((value) => Buffer.byteLength(value, 'utf8') <= 72);

const createSchema = z.discriminatedUnion('account_mode', [
  z.object({
    account_mode: z.literal('new'),
    first_name: z.string().trim().min(1).max(100),
    last_name: z.string().trim().min(1).max(100),
    email: emailSchema,
    password: passwordSchema,
    ...profileFields,
  }).strict(),
  z.object({
    account_mode: z.literal('existing'),
    user_id: z.coerce.number().int().positive(),
    ...profileFields,
  }).strict(),
]);
const updateSchema = z.object({
  user_id: z.coerce.number().int().positive().optional(),
  ...Object.fromEntries(Object.entries(profileFields).map(([key, value]) => [key, value.optional()])),
}).strict().refine((data) => Object.keys(data).length > 0);

const listSchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  staff_type: z.enum(['VETERINARIAN', 'VET_ASSISTANT', 'ASV', 'ADMINISTRATIVE', 'LABORATORY']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
}).strict();

const eligibleUsersSchema = z.object({
  staff_type: z.enum(['VETERINARIAN', 'VET_ASSISTANT', 'ASV', 'ADMINISTRATIVE', 'LABORATORY']),
  staff_id: z.coerce.number().int().positive().optional(),
}).strict();

export const staffRouter = Router();

staffRouter.use(authenticate);

// Liste (via listStaffProfiles)
staffRouter.get('/', requirePermission('staff.read'), validate(listSchema, 'query'), asyncHandler(listStaffProfiles));

staffRouter.get('/eligible-users', requirePermission('staff.write'), validate(eligibleUsersSchema, 'query'), asyncHandler(listEligibleStaffUsers));

// Création (via createStaffProfile)
staffRouter.post('/', requirePermission('staff.write'), validate(createSchema), asyncHandler(createStaffProfile));

// Mise à jour (via updateStaffProfile)
staffRouter.put('/:id', requirePermission('staff.write'), validate(idSchema, 'params'), validate(updateSchema), asyncHandler(updateStaffProfile));

// Suppression (via deleteStaff)
staffRouter.delete('/:id', requirePermission('staff.write'), validate(idSchema, 'params'), asyncHandler(deleteStaff));