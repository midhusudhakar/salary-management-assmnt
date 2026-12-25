import { z } from 'zod';

export const DEPARTMENTS = [
  'Data', 'Engineering', 'Finance', 'Human Resources', 'Marketing', 'Product', 'Sales', 'Support',
] as const;

// 'QA  Engineer ' and 'QA Engineer' must be the same job title, or averages would split.
const text = (max: number) =>
  z.string('Is required').transform((value) => value.trim().replace(/\s+/g, ' ')).pipe(z.string().min(2, 'Is too short').max(max, 'Is too long'));

export const employeeInput = z.object({
  fullName: text(120),
  email: z.string('Is required').trim().toLowerCase().pipe(z.email('Must be a valid email address')),
  jobTitle: text(80),
  department: z.enum(DEPARTMENTS, 'Choose a department'),
  countryCode: z.string('Choose a country').length(2, 'Choose a country'),
  employmentType: z.enum(['full_time', 'part_time', 'contract'], 'Choose an employment type'),
  salary: z
    .number('Must be a number')
    .positive('Must be greater than 0')
    .max(100_000_000_000, 'Is too large')
    .refine((value) => Number(value.toFixed(2)) === value, 'Can have at most 2 decimal places'),
  hireDate: z.iso.date('Must be a date'),
});

// An update also sends the version it was based on, and can say why the salary changed.
export const employeeUpdate = employeeInput.extend({
  version: z.int().positive(),
  salaryReason: z.string().trim().max(200, 'Is too long').default(''),
});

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

export type EmployeeInput = z.infer<typeof employeeInput>;
export type ListQuery = z.infer<typeof listQuery>;
