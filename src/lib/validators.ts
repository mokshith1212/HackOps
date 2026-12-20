import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters").max(100),
  organization: z.string().max(100).optional(),
  role: z.enum(["PARTICIPANT", "ORGANIZER", "MENTOR", "JUDGE"]).default("PARTICIPANT"),
  skills: z.array(z.string()).optional(),
});

export const createEventSchema = z.object({
  title: z.string().min(3).max(120),
  tagline: z.string().min(5).max(200),
  description: z.string().min(10).max(4000),
  venue: z.string().min(2).max(200),
  startsAt: z.string().min(1),
  endsAt: z.string().min(1),
  registrationDeadline: z.string().min(1),
  submissionDeadline: z.string().min(1),
  maxTeamSize: z.coerce.number().int().min(1).max(10).default(4),
  maxParticipants: z.coerce.number().int().min(10).max(10000).default(250),
  status: z.enum(["DRAFT", "REGISTRATION_OPEN", "LIVE", "JUDGING", "COMPLETED"]).default("REGISTRATION_OPEN"),
  tracks: z
    .array(
      z.object({
        name: z.string().min(2).max(60),
        description: z.string().max(300).default(""),
        colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#C66B43"),
      })
    )
    .optional(),
});

export const createTeamSchema = z.object({
  eventId: z.string().min(1),
  trackId: z.string().optional().nullable(),
  name: z.string().min(2, "Team name is required").max(80),
  tagline: z.string().min(4, "Add a concise tagline").max(140),
  description: z.string().min(8, "Describe what your team is building").max(1500),
  tableNumber: z.string().max(20).optional().nullable(),
  lookingForSkills: z.array(z.string()).default([]),
  recruiting: z.boolean().default(true),
});

export const joinRequestSchema = z.object({
  teamId: z.string().min(1),
  message: z.string().max(400).optional(),
});

export const respondJoinRequestSchema = z.object({
  action: z.enum(["ACCEPT", "REJECT"]),
});

export const submissionSchema = z.object({
  teamId: z.string().min(1),
  title: z.string().min(3, "Project title is required").max(120),
  summary: z.string().min(15, "Provide a concise project summary").max(2500),
  githubUrl: z
    .string()
    .url("Must be a valid GitHub URL")
    .refine((val) => /^https?:\/\//i.test(val), "URL must start with http:// or https://"),
  demoUrl: z
    .string()
    .url("Must be a valid URL")
    .optional()
    .or(z.literal("")),
  pitchDeckUrl: z
    .string()
    .url("Must be a valid URL")
    .optional()
    .or(z.literal("")),
  techStack: z.array(z.string()).default([]),
});

export const checkInScanSchema = z.object({
  token: z.string().min(4, "QR payload is required"),
  eventId: z.string().min(1),
  type: z.enum(["CHECK_IN", "MEAL_BREAKFAST", "MEAL_LUNCH", "MEAL_DINNER", "SWAG"]),
  notes: z.string().max(200).optional(),
});

export const createTicketSchema = z.object({
  eventId: z.string().min(1),
  teamId: z.string().optional().nullable(),
  trackId: z.string().optional().nullable(),
  tableNumber: z.string().min(1, "Table number is required").max(20),
  title: z.string().min(4, "Provide a short issue title").max(120),
  description: z.string().min(8, "Describe the issue briefly").max(1000),
  priority: z.enum(["LOW", "NORMAL", "HIGH"]).default("NORMAL"),
});

export const updateTicketSchema = z.object({
  action: z.enum(["CLAIM", "START", "RESOLVE", "CANCEL", "REOPEN"]),
  feedbackNotes: z.string().max(1000).optional(),
});

export const rubricSchema = z.object({
  eventId: z.string().min(1),
  name: z.string().min(3).max(100),
  description: z.string().max(500).optional(),
  criteria: z
    .array(
      z.object({
        id: z.string().optional(),
        name: z.string().min(2).max(60),
        description: z.string().max(300).default(""),
        weight: z.coerce.number().min(1).max(100),
        maxScore: z.coerce.number().int().min(1).max(100).default(10),
      })
    )
    .min(1, "At least one criterion is required"),
});

export const scoreSchema = z.object({
  teamId: z.string().min(1),
  criterionScores: z.record(z.string(), z.coerce.number().min(0)),
  notes: z.string().max(1500).optional(),
  status: z.enum(["DRAFT", "SUBMITTED"]).default("DRAFT"),
});

export const sponsorSchema = z.object({
  eventId: z.string().min(1),
  name: z.string().min(2).max(100),
  tier: z.enum(["PLATINUM", "GOLD", "SILVER", "COMMUNITY"]),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  contactName: z.string().max(100).optional(),
  contactEmail: z.string().email().optional().or(z.literal("")),
  website: z.string().url().optional().or(z.literal("")),
  status: z.enum(["CONFIRMED", "PENDING"]).default("CONFIRMED"),
  notes: z.string().max(500).optional(),
});

export const budgetItemSchema = z.object({
  eventId: z.string().min(1),
  title: z.string().min(2).max(120),
  category: z.enum(["VENUE", "FOOD", "PRIZES", "SWAG", "LOGISTICS"]),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  type: z.enum(["EXPENSE", "PLANNED"]).default("EXPENSE"),
  vendor: z.string().max(120).optional(),
  notes: z.string().max(500).optional(),
});

export const profileUpdateSchema = z.object({
  name: z.string().min(2).max(80),
  organization: z.string().max(100).optional(),
  title: z.string().max(100).optional(),
  bio: z.string().max(600).optional(),
  skills: z.array(z.string()).default([]),
  githubUrl: z.string().url().optional().or(z.literal("")),
  linkedinUrl: z.string().url().optional().or(z.literal("")),
  phone: z.string().max(30).optional(),
});
