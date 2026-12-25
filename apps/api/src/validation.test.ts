import { describe, expect, it } from 'vitest';
import { employeeInput, listQuery } from './validation.js';

const valid = {
  fullName: 'Asha Rao',
  email: 'asha@example.com',
  jobTitle: 'QA Engineer',
  department: 'Engineering',
  countryCode: 'IN',
  employmentType: 'full_time',
  salary: 1_200_000,
  hireDate: '2024-03-01',
};

describe('employeeInput', () => {
  it('cleans up spaces and upper case', () => {
    const result = employeeInput.parse({ ...valid, jobTitle: ' QA   Engineer ', email: ' Asha@Example.com ' });
    expect(result).toEqual(valid);
  });

  it.each([
    ['fullName', ' '],
    ['email', 'not-an-email'],
    ['department', 'Magic'],
    ['salary', 0],
    ['salary', -5],
    ['salary', 10.123],
    ['salary', '1000'],
    ['hireDate', '2024-02-30'],
  ])('rejects %s = %j', (field, value) => {
    const result = employeeInput.safeParse({ ...valid, [field]: value });
    expect(result.error?.issues[0]?.path).toEqual([field]);
  });
});

describe('listQuery', () => {
  it('has defaults', () => {
    expect(listQuery.parse({})).toMatchObject({ page: 1, pageSize: 20, sort: 'fullName', order: 'asc' });
  });

  it('limits the page size and allows only known sort fields', () => {
    expect(listQuery.safeParse({ pageSize: '5000' }).success).toBe(false);
    expect(listQuery.safeParse({ sort: 'salary; DROP TABLE employees' }).success).toBe(false);
  });
});
