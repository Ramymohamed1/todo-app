import { z } from 'zod';

export const createProjectSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(60),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex color such as #4f6bed')
    .optional(),
});

export const updateProjectSchema = createProjectSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: 'Send at least one field to update' },
);

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
