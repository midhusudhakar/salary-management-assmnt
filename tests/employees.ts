import { randomUUID } from 'node:crypto';
import { test as base, expect } from '@playwright/test';

/** A valid employee with a unique email address. Pass only the fields that matter for the test. */
export const person = (fields = {}) => ({
  fullName: 'Test Person',
  email: `test.${randomUUID()}@example.com`,
  jobTitle: 'QA Engineer',
  department: 'Engineering',
  countryCode: 'US',
  employmentType: 'full_time',
  salary: 100_000,
  hireDate: '2024-01-15',
  ...fields,
});

type Employee = ReturnType<typeof person> & { id: number; currency: string; version: number };

/** Gives a test `addEmployee`, and deletes what it added when the test ends, also when it fails. */
export const test = base.extend<{ addEmployee: (fields?: object) => Promise<Employee> }>({
  addEmployee: async ({ request }, use) => {
    const ids: number[] = [];
    await use(async (fields) => {
      const response = await request.post('/api/v1/employees', { data: person(fields) });
      expect(response.status(), await response.text()).toBe(201);
      const employee: Employee = await response.json();
      ids.push(employee.id);
      return employee;
    });
    for (const id of ids) await request.delete(`/api/v1/employees/${id}`);
  },
});

export { expect };
