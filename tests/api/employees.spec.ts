import { expect, person, test } from '../employees.js';

const URL = '/api/v1/employees';

test('adds an employee and returns it with the currency of the country', async ({ request, addEmployee }) => {
  const input = person({ countryCode: 'IN', salary: 2_500_000.5 });
  const added = await addEmployee(input);
  expect(added).toMatchObject({ ...input, currency: 'INR', version: 1 });
  expect(await (await request.get(`${URL}/${added.id}`)).json()).toEqual(added);
});

test('names every invalid field in one answer', async ({ request }) => {
  const response = await request.post(URL, { data: person({ email: 'nope', salary: -5, countryCode: '' }) });
  expect(response.status()).toBe(422);
  const { error } = await response.json();
  expect(Object.keys(error.fields).sort()).toEqual(['countryCode', 'email', 'salary']);
});

test('refuses an email address in use, until that employee is deleted', async ({ request, addEmployee }) => {
  const first = await addEmployee();
  const second = await request.post(URL, { data: person({ email: first.email.toUpperCase() }) });
  expect(second.status()).toBe(409);

  await request.delete(`${URL}/${first.id}`);
  await addEmployee({ email: first.email });
});

test('only one of several saves at the same moment wins', async ({ request, addEmployee }) => {
  const { id, version, ...employee } = await addEmployee();
  const answers = await Promise.all(
    [101_000, 102_000, 103_000, 104_000].map((salary) =>
      request.put(`${URL}/${id}`, { data: { ...employee, salary, version } }),
    ),
  );
  expect(answers.map((answer) => answer.status()).sort()).toEqual([200, 409, 409, 409]);
});

test('keeps the salary history with the reason', async ({ request, addEmployee }) => {
  const { id, version, ...employee } = await addEmployee({ salary: 100_000 });
  await request.put(`${URL}/${id}`, { data: { ...employee, salary: 110_000, version, salaryReason: 'Promotion' } });
  const { items } = await (await request.get(`${URL}/${id}/salary-history`)).json();
  expect(items).toMatchObject([
    { salary: 110_000, currency: 'USD', reason: 'Promotion' },
    { salary: 100_000, currency: 'USD', reason: 'Starting salary' },
  ]);
});

test('a deleted employee is gone everywhere', async ({ request, addEmployee }) => {
  const { id, email } = await addEmployee();
  expect((await request.delete(`${URL}/${id}`)).status()).toBe(204);
  expect((await request.get(`${URL}/${id}`)).status()).toBe(404);
  expect((await request.delete(`${URL}/${id}`)).status()).toBe(404);
  expect((await (await request.get(URL, { params: { search: email } })).json()).total).toBe(0);
});

test('searches in any part of the name and combines filters', async ({ request, addEmployee }) => {
  const { id } = await addEmployee({ fullName: 'Quillon Xanderbee', countryCode: 'DE' });
  const find = async (country: string) =>
    (await request.get(URL, { params: { search: 'LON xander', country, department: 'Engineering' } })).json();
  expect(await find('DE')).toMatchObject({ total: 1, items: [{ id }] });
  expect(await find('JP')).toMatchObject({ total: 0 });
});

test('treats wildcards and SQL in a search as plain text', async ({ request }) => {
  for (const search of ['%', "' OR 1=1 --"]) {
    expect((await (await request.get(URL, { params: { search } })).json()).total).toBe(0);
  }
});

test('nobody is on two pages', async ({ request }) => {
  const ids = new Set<number>();
  for (const page of [1, 2, 3]) {
    // Some people in Japan share a hire date, and no other test adds anyone there.
    const params = { country: 'JP', sort: 'hireDate', page, pageSize: 50 };
    const { items } = await (await request.get(URL, { params })).json();
    for (const item of items) ids.add(item.id);
  }
  expect(ids.size).toBe(150);
});

test('refuses invalid paging and sorting', async ({ request }) => {
  for (const query of ['page=0', 'pageSize=101', 'sort=password']) {
    expect((await request.get(`${URL}?${query}`)).status(), query).toBe(422);
  }
});
