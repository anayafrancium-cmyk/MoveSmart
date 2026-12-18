import { z } from 'zod';

export const uuidSchema = z.string().uuid('Must be a valid UUID');

export const stopsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  area: z.string().trim().max(120).optional(),
  stopType: z.enum(['metro_station', 'metrobus_station', 'bus_stop', 'hub', 'landmark']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const nearbyStopsQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  limit: z.coerce.number().int().min(1).max(10).default(3),
});

export const routeRequestSchema = z.object({
  originStopId: z.string().uuid('Origin must be selected from available stops'),
  destinationStopId: z.string().uuid('Destination must be selected from available stops'),
  maxBudgetPkr: z.coerce.number().min(0, 'Budget cannot be negative').max(10000).optional(),
  maxDurationMinutes: z.coerce.number().int().min(1, 'Max duration must be at least 1 minute').max(600).optional(),
  maxWalkingDistanceKm: z.coerce.number().min(0, 'Walking distance cannot be negative').max(30).optional(),
  maxTransfers: z.coerce.number().int().min(0, 'Transfers cannot be negative').max(10).optional(),
  allowedModes: z.array(z.string().trim().min(1)).min(1, 'Select at least one transport mode').optional(),
  priority: z.enum(['cheapest', 'fastest', 'balanced']).default('balanced'),
  arrivalDeadline: z
    .string()
    .datetime({ offset: true, message: 'Arrival deadline must be a valid ISO datetime' })
    .or(z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid arrival deadline date'))
    .optional(),
  uncertaintyBufferMinutes: z.coerce.number().int().min(0).max(120).default(10),
});

export const startJourneySchema = z.object({
  originStopId: z.string().uuid(),
  destinationStopId: z.string().uuid(),
  originLabel: z.string().trim().min(1).max(160),
  destinationLabel: z.string().trim().min(1).max(160),
  routeCategory: z.enum(['cheapest', 'fastest', 'balanced']),
  constraints: z.record(z.unknown()).default({}),
  selectedRoute: z.record(z.unknown()),
  estimatedDurationMinutes: z.coerce.number().int().min(0).max(1440),
  estimatedFarePkr: z.coerce.number().min(0).max(100000),
  sessionToken: z.string().trim().min(6).max(100).optional(),
});

export const endJourneySchema = z.object({
  status: z.enum(['completed', 'cancelled']).default('completed'),
  actualDurationMinutes: z.coerce.number().int().min(0).max(1440).optional(),
});

export const feedbackSchema = z.object({
  journeyId: z.string().uuid().optional(),
  connectionId: z.string().uuid().optional(),
  modeId: z.string().uuid('Please select a valid transportation mode'),
  estimatedFarePkr: z.coerce.number().min(0, 'Estimated fare cannot be negative').max(100000),
  actualFarePkr: z.coerce.number().min(0, 'Actual fare cannot be negative').max(100000),
  estimatedDurationMinutes: z.coerce.number().int().min(0).max(1440),
  actualDurationMinutes: z.coerce.number().int().min(0).max(1440),
  comments: z.string().trim().max(1000).default(''),
});

export const disruptionCategoryEnum = z.enum([
  'service_disruption',
  'route_closure',
  'unusual_delay',
  'crowding',
  'accessibility_issue',
  'other',
]);

export const createReportSchema = z.object({
  category: disruptionCategoryEnum,
  description: z.string().trim().min(8, 'Please provide at least 8 characters describing the issue').max(1000),
  modeId: z.string().uuid().optional(),
  stopId: z.string().uuid().optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  useAiClassification: z.boolean().optional().default(false),
});

export const moderateReportSchema = z.object({
  status: z.enum(['verified', 'rejected']),
  moderationNotes: z.string().trim().max(500).optional(),
});

export const assistantRequestSchema = z.object({
  message: z.string().trim().min(2, 'Please enter a travel request').max(1000),
  clarificationContext: z
    .object({
      originStopId: z.string().uuid().optional(),
      destinationStopId: z.string().uuid().optional(),
      maxBudgetPkr: z.number().min(0).optional(),
      maxDurationMinutes: z.number().int().min(1).optional(),
      maxWalkingDistanceKm: z.number().min(0).optional(),
      maxTransfers: z.number().int().min(0).optional(),
      allowedModes: z.array(z.string()).optional(),
      priority: z.enum(['cheapest', 'fastest', 'balanced']).optional(),
    })
    .optional(),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().email('Valid email is required').max(255).transform((v) => v.toLowerCase()),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').transform((v) => v.toLowerCase()),
  password: z.string().min(1, 'Password is required'),
});
