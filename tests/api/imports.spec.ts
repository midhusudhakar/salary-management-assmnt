import type { APIRequestContext } from '@playwright/test';
import { expect, person, test } from '../employees.js';

const HEADER = 'fullName,email,jobTitle,department,country,employmentType,salary,hireDate';
const line = (email: string, salary: number | string = 50_000) =>
  `Anna Rossi,${email},Accountant,Finance,Singapore,full_time,${salary},2024-01-01`;

/** Uploads a file and waits until the worker has finished it. */
async function importFile(request: APIRequestContext, ...lines: string[]) {
  const response = await request.post('/api/v1/imports', { headers: { 'content-type': 'text/csv' }, data: lines.join('\n') });
  expect(response.status()).toBe(202);
  const { id } = await response.json();
  const read = async () => (await request.get(`/api/v1/imports/${id}`)).json();
  await expect.poll(async () => (await read()).status, { timeout: 20_000, intervals: [100] }).not.toBe('queued');
  return read();
}

async function remove(request: APIRequestContext, email: string) {
  const { items } = await (await request.get('/api/v1/employees', { params: { search: email } })).json();
  for (const { id } of items) await request.delete(`/api/v1/employees/${id}`);
}

test('imports the good rows and explains the others', async ({ request, addEmployee }) => {
  const existing = await addEmployee();
  const { email } = person();
  const result = await importFile(request, HEADER, line(email), line('bad@example.com', 'lots'), line(existing.email));
  expect(result).toMatchObject({
    status: 'completed',
    totalRows: 3,
    importedRows: 1,
    errors: [{ row: 3, message: 'salary: Must be a number' }, { row: 4, message: 'email: Is already in use' }],
  });
  await remove(request, email);
});

test('importing the same file twice adds nobody twice', async ({ request }) => {
  const { email } = person();
  expect(await importFile(request, HEADER, line(email))).toMatchObject({ importedRows: 1 });
  expect(await importFile(request, HEADER, line(email))).toMatchObject({ importedRows: 0 });
  await remove(request, email);
});

test('fails a file without the right columns, and says which', async ({ request }) => {
  const result = await importFile(request, 'fullName,email', 'A B,a@example.com');
  expect(result).toMatchObject({ status: 'failed', importedRows: 0 });
  expect(result.errors[0].message).toContain('Missing columns: jobTitle');
});

test('refuses an empty file', async ({ request }) => {
  const response = await request.post('/api/v1/imports', { headers: { 'content-type': 'text/csv' }, data: ' ' });
  expect(response.status()).toBe(422);
});
