import { describe, expect, it } from 'vitest';
import { listQuery } from './validation.js';

describe('listQuery', () => {
  it('has defaults', () => {
    expect(listQuery.parse({})).toMatchObject({ page: 1, pageSize: 20, sort: 'fullName', order: 'asc' });
  });

  it('limits the page size and allows only known sort fields', () => {
    expect(listQuery.safeParse({ pageSize: '5000' }).success).toBe(false);
    expect(listQuery.safeParse({ sort: 'salary; DROP TABLE employees' }).success).toBe(false);
  });
});
