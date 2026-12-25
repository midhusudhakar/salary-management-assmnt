import { expect, person, test } from '../employees.js';

test('HR adds, corrects and deletes an employee', async ({ page }) => {
  const { email } = person();
  const dialog = page.getByRole('dialog');
  await page.goto('/employees');

  await page.getByRole('button', { name: 'Add employee' }).click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByText('Some fields are not valid')).toBeVisible();

  await dialog.getByLabel('Full name').fill('Asha Menon');
  await dialog.getByLabel('Email').fill(email);
  await dialog.getByRole('combobox', { name: 'Job title' }).fill('QA Engineer');
  await dialog.getByRole('combobox', { name: 'Department' }).click();
  await page.getByRole('option', { name: 'Engineering' }).click();
  await dialog.getByRole('combobox', { name: 'Country' }).click();
  await page.getByRole('option', { name: 'India' }).click();
  await dialog.getByLabel(/Yearly salary/).fill('1500000');
  await dialog.getByLabel('Hire date').fill('2025-01-06');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();

  await page.getByLabel('Search').fill(email);
  await expect(page.getByText('1 found', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Edit' }).click();
  await dialog.getByLabel(/Yearly salary/).fill('1700000');
  await dialog.getByLabel('Reason for').fill('Promotion');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('₹1,700,000')).toBeVisible();

  await page.getByRole('button', { name: 'Asha Menon' }).click();
  await expect(dialog.getByText('Promotion')).toBeVisible();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Delete' }).click();
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('No employees match')).toBeVisible();
});

test('HR reads the average for a job title in a country', async ({ page }) => {
  await page.goto('/employees');
  await page.getByRole('link', { name: 'Salary insights' }).click();
  await expect(page.getByText('Largest pay gaps')).toBeVisible();
  await page.getByRole('combobox', { name: 'Country' }).click();
  await page.getByRole('option', { name: 'India' }).click();
  await page.getByRole('combobox', { name: 'Job title' }).click();
  await page.getByRole('option', { name: 'QA Engineer' }).click();
  await expect(page.getByText(/average.*₹|₹.*average/i).first()).toBeVisible();
});

test('HR imports a file and sees which row needs attention', async ({ page, request }) => {
  const { email } = person();
  const file = [
    'fullName,email,jobTitle,department,country,employmentType,salary,hireDate',
    `Anna Rossi,${email},Accountant,Finance,Singapore,full_time,50000,2024-01-01`,
    'Bad Row,bad@example.com,Accountant,Finance,Atlantis,full_time,50000,2024-01-01',
  ].join('\n');
  const dialog = page.getByRole('dialog');
  await page.goto('/employees');
  await page.getByRole('button', { name: 'Import' }).click();
  await page.locator('input[type=file]').setInputFiles({ name: 'new.csv', mimeType: 'text/csv', buffer: Buffer.from(file) });
  await dialog.getByRole('button', { name: 'Import' }).click();
  await expect(dialog.getByText('1 of 2 employees were imported')).toBeVisible({ timeout: 15_000 });
  await expect(dialog.getByText('country: Choose a country')).toBeVisible();

  await dialog.getByRole('button', { name: 'Close' }).last().click();
  await page.getByLabel('Search').fill(email);
  await expect(page.getByText('1 found', { exact: true })).toBeVisible();
  const { items } = await (await request.get('/api/v1/employees', { params: { search: email } })).json();
  await request.delete(`/api/v1/employees/${items[0].id}`);
});
