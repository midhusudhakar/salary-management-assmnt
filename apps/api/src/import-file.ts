import { parse } from 'csv-parse/sync';
import { employeeInput, type EmployeeInput } from './validation.js';

export const COLUMNS = [
  'fullName', 'email', 'jobTitle', 'department', 'country', 'employmentType', 'salary', 'hireDate',
] as const;
const MAX_ROWS = 10_000;

export type RowError = { row: number; message: string };
export type ValidRow = { row: number; employee: EmployeeInput };

/** The file as a whole can't be used, so trying again would not help. */
export class UnusableFile extends Error {}

/** Checks every row, so HR gets one complete list of problems instead of one at a time. */
export function checkImport(content: string, countries: { code: string; name: string }[]) {
  const records = readRecords(content);
  const codes = new Map(countries.flatMap(({ code, name }) => [[code.toLowerCase(), code], [name.toLowerCase(), code]]));
  const rowByEmail = new Map<string, number>();
  const valid: ValidRow[] = [];
  const errors: RowError[] = [];

  records.forEach((record, index) => {
    const row = index + 2; // as a spreadsheet counts: row 1 is the header
    const parsed = employeeInput.safeParse({
      ...record,
      countryCode: codes.get((record.country ?? '').toLowerCase()), // 'IN' and 'India' both work
      employmentType: record.employmentType || 'full_time',
      salary: record.salary ? Number(record.salary) : undefined,
    });
    if (!parsed.success) {
      const problems = parsed.error.issues.map(({ path, message }) => `${path.join('.')}: ${message}`);
      errors.push({ row, message: problems.join('; ').replace('countryCode', 'country') });
      return;
    }
    const firstRow = rowByEmail.get(parsed.data.email);
    if (firstRow) {
      errors.push({ row, message: `email: Is already used in row ${firstRow}` });
      return;
    }
    rowByEmail.set(parsed.data.email, row);
    valid.push({ row, employee: parsed.data });
  });
  return { total: records.length, valid, errors };
}

function readRecords(content: string): Partial<Record<string, string>>[] {
  let records: Partial<Record<string, string>>[];
  try {
    records = parse(content, { columns: true, bom: true, skip_empty_lines: true, trim: true });
  } catch (error) {
    throw new UnusableFile(`This is not a valid CSV file: ${(error as Error).message}`);
  }
  const first = records[0];
  if (!first) throw new UnusableFile('The file contains no employees');
  if (records.length > MAX_ROWS) throw new UnusableFile(`The file has more than ${MAX_ROWS} rows`);
  const missing = COLUMNS.filter((column) => column !== 'employmentType' && !(column in first));
  if (missing.length > 0) throw new UnusableFile(`Missing columns: ${missing.join(', ')}`);
  return records;
}
