import { z } from 'zod';

export const DEPARTMENTS = [
  'Data', 'Engineering', 'Finance', 'Human Resources', 'Marketing', 'Product', 'Sales', 'Support',
] as const;

export const listQuery = z.object({
  search: z.string().trim().max(100).default(''),
  country: z.string().length(2).optional(),
  department: z.enum(DEPARTMENTS).optional(),
  sort: z.enum(['fullName', 'salary', 'hireDate']).default('fullName'),
  order: z.enum(['asc', 'desc']).default('asc'),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const idParam = z.object({ id: z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER) });

export type ListQuery = z.infer<typeof listQuery>;
