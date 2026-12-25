import { expect, test } from '../employees.js';

// Before these tests, scripts/run-tests.sh deleted employee 1 and restarted the application.

test('a fresh start creates 10,000 employees, and a restart adds none', async ({ request }) => {
  const { total } = await (await request.get('/api/v1/employees')).json();
  expect(total).toBe(9_999);
});

test('a deleted employee stays deleted after a restart', async ({ request }) => {
  expect((await request.get('/api/v1/employees/1')).status()).toBe(404);
});

test('seeded employees have a full name and a salary', async ({ request }) => {
  const { items } = await (await request.get('/api/v1/employees?pageSize=100')).json();
  expect(items).toHaveLength(100);
  for (const employee of items) {
    expect(employee.fullName).toMatch(/^\S+ \S+$/);
    expect(employee.salary).toBeGreaterThan(0);
  }
});
