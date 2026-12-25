import { expect, test } from 'vitest';
import { generateEmployees } from './seed-data.js';

const employees = generateEmployees(10_000, ['Asha', 'Max'], ['Rao', 'Weber']);

test('creates the same employees on every run', () => {
  expect(generateEmployees(10_000, ['Asha', 'Max'], ['Rao', 'Weber'])).toEqual(employees);
});

test('combines first and last names from the two lists', () => {
  const names = new Set(employees.map((employee) => employee.fullName));
  expect([...names].sort()).toEqual(['Asha Rao', 'Asha Weber', 'Max Rao', 'Max Weber']);
});

test('gives everyone a unique email and a positive salary', () => {
  expect(new Set(employees.map((employee) => employee.email)).size).toBe(10_000);
  expect(employees.every((employee) => employee.salary > 0)).toBe(true);
});
