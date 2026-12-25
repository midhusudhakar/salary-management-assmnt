import { randomUUID } from 'node:crypto';
import { expect, test } from '../employees.js';

const URL = '/api/v1/insights';

test('calculates minimum, maximum, average and median for a country', async ({ request, addEmployee }) => {
  // The seed leaves France empty, and only this test adds people there, so the figures are exact.
  for (const salary of [40_000, 50_000, 60_000, 100_000]) await addEmployee({ countryCode: 'FR', salary });
  const { items } = await (await request.get(`${URL}/countries`)).json();
  expect(items.find((item: { code: string }) => item.code === 'FR')).toMatchObject({
    currency: 'EUR', headcount: 4, min: 40_000, max: 100_000, average: 62_500, median: 55_000,
  });
});

test('calculates the average for a job title, and shows a change at once', async ({ request, addEmployee }) => {
  const jobTitle = `Tester ${randomUUID()}`; // a title that nobody else has
  const figures = async () => {
    const { items } = await (await request.get(`${URL}/countries/GB/job-titles`)).json();
    return items.find((item: { jobTitle: string }) => item.jobTitle === jobTitle);
  };
  const { id, version, ...employee } = await addEmployee({ countryCode: 'GB', jobTitle, salary: 50_000 });
  expect(await figures()).toMatchObject({ headcount: 1, average: 50_000 });

  await request.put(`/api/v1/employees/${id}`, { data: { ...employee, salary: 60_000, version } });
  expect(await figures()).toMatchObject({ headcount: 1, average: 60_000 });

  await addEmployee({ countryCode: 'GB', jobTitle, salary: 80_000 });
  expect(await figures()).toMatchObject({ headcount: 2, average: 70_000 });
});

test('finds someone far from the median, but not in a small group', async ({ request, addEmployee }) => {
  const jobTitle = `Tester ${randomUUID()}`;
  const gap = async (id: number) => {
    const { items } = await (await request.get(`${URL}/pay-gaps`)).json();
    return items.find((item: { id: number }) => item.id === id);
  };
  for (let i = 0; i < 3; i++) await addEmployee({ jobTitle, salary: 60_000 });
  const { id } = await addEmployee({ jobTitle, salary: 6_000 });
  expect(await gap(id)).toBeUndefined(); // four people are too few to compare

  await addEmployee({ jobTitle, salary: 60_000 });
  expect(await gap(id)).toMatchObject({ peerMedian: 60_000, gapPercent: -90 });
});

test('refuses an unknown country', async ({ request }) => {
  expect((await request.get(`${URL}/countries/ZZ/job-titles`)).status()).toBe(404);
  expect((await request.get(`${URL}/countries/Mexico/job-titles`)).status()).toBe(422);
});
