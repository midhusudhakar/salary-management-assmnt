import { expect, it } from 'vitest';
import { checkImport } from './import-file.js';

const COUNTRIES = [{ code: 'IN', name: 'India' }, { code: 'DE', name: 'Germany' }];
const HEADER = 'fullName,email,jobTitle,department,country,employmentType,salary,hireDate';
const check = (...lines: string[]) => checkImport(lines.join('\r\n'), COUNTRIES);

it('accepts a country as code or name, and names with a comma in quotes', () => {
  const { valid, errors } = check(
    `\uFEFF${HEADER}`, // Excel starts its files with this invisible character
    '"Rao, Asha",asha@example.com,QA Engineer,Engineering,in,full_time,1200000,2024-01-15',
    'Max Weber,max@example.com,Accountant,Finance,Germany,,61000.50,2023-06-01',
  );
  expect(errors).toEqual([]);
  expect(valid.map(({ employee }) => employee)).toMatchObject([
    { fullName: 'Rao, Asha', countryCode: 'IN', salary: 1_200_000 },
    { fullName: 'Max Weber', countryCode: 'DE', salary: 61_000.5, employmentType: 'full_time' },
  ]);
});

it('keeps the good rows and names the row and problem of the others', () => {
  const { total, valid, errors } = check(
    HEADER,
    'Asha Rao,asha@example.com,QA Engineer,Engineering,IN,full_time,1200000,2024-01-15',
    'No Country,a@example.com,QA Engineer,Engineering,Atlantis,full_time,1,2024-01-15',
    'No Salary,b@example.com,QA Engineer,Engineering,IN,full_time,,2024-01-15',
    'Copy Cat,ASHA@example.com,QA Engineer,Engineering,IN,full_time,1,2024-01-15',
  );
  expect(total).toBe(4);
  expect(valid.map(({ row }) => row)).toEqual([2]);
  expect(errors).toEqual([
    { row: 3, message: 'country: Choose a country' },
    { row: 4, message: 'salary: Must be a number' },
    { row: 5, message: 'email: Is already used in row 2' },
  ]);
});

it('refuses a file that it cannot use at all', () => {
  expect(() => check(HEADER)).toThrow('no employees');
  expect(() => check('fullName,email', 'A B,a@example.com')).toThrow('Missing columns: jobTitle');
  expect(() => check(HEADER, 'only,two')).toThrow('not a valid CSV');
});
