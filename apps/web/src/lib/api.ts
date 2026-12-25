export interface EmployeeInput {
  fullName: string;
  email: string;
  jobTitle: string;
  department: string;
  countryCode: string;
  employmentType: string;
  salary: number;
  hireDate: string;
}

export interface Employee extends EmployeeInput {
  id: number;
  countryName: string;
  currency: string;
  version: number;
}

export interface SalaryChange {
  id: number;
  salary: number;
  currency: string;
  reason: string;
  changedAt: string;
}

export interface Reference {
  countries: { code: string; name: string; currency: string }[];
  jobTitles: string[];
  departments: string[];
}

export interface Import {
  id: string;
  status: 'queued' | 'completed' | 'failed';
  totalRows: number;
  importedRows: number;
  errors: { row: number; message: string }[];
}

export class ApiError extends Error {
  constructor(message: string, readonly fields: Record<string, string> = {}) {
    super(message);
  }
}

export async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  return send(path, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
}

export const uploadCsv = (file: File) =>
  send<Import>(`/imports?${new URLSearchParams({ fileName: file.name })}`, {
    method: 'POST',
    headers: { 'content-type': 'text/csv' },
    body: file,
  });

async function send<T>(path: string, options: RequestInit): Promise<T> {
  const response = await fetch(`/api/v1${path}`, options);
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (response.ok && data) return data;
  throw new ApiError(data?.error?.message ?? 'The server did not answer. Please try again.', data?.error?.fields);
}

export const formatMoney = (amount: number, currency: string) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);

export const formatNumber = (value: number) => new Intl.NumberFormat('en-US').format(value);
