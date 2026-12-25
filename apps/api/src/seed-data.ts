const JOBS = [
  { title: 'Software Engineer', department: 'Engineering', usd: 120_000 },
  { title: 'Senior Software Engineer', department: 'Engineering', usd: 160_000 },
  { title: 'QA Engineer', department: 'Engineering', usd: 95_000 },
  { title: 'Data Analyst', department: 'Data', usd: 90_000 },
  { title: 'Product Manager', department: 'Product', usd: 145_000 },
  { title: 'Product Designer', department: 'Product', usd: 110_000 },
  { title: 'Account Executive', department: 'Sales', usd: 85_000 },
  { title: 'Marketing Specialist', department: 'Marketing', usd: 75_000 },
  { title: 'Support Specialist', department: 'Support', usd: 55_000 },
  { title: 'Accountant', department: 'Finance', usd: 80_000 },
  { title: 'HR Specialist', department: 'Human Resources', usd: 72_000 },
];

// factor turns a US salary in dollars into a typical local salary in local currency.
const COUNTRIES = [
  { code: 'IN', factor: 22, roundTo: 10_000 },
  { code: 'US', factor: 1, roundTo: 500 },
  { code: 'GB', factor: 0.55, roundTo: 500 },
  { code: 'DE', factor: 0.6, roundTo: 500 },
  { code: 'CA', factor: 0.95, roundTo: 500 },
  { code: 'BR', factor: 1.9, roundTo: 1_000 },
  { code: 'AU', factor: 1.05, roundTo: 500 },
  { code: 'SG', factor: 0.95, roundTo: 500 },
  { code: 'JP', factor: 72, roundTo: 50_000 },
];

const DAY = 86_400_000;
const FIRST_HIRE = Date.UTC(2015, 0, 1);

export interface SeedEmployee {
  fullName: string;
  email: string;
  jobTitle: string;
  department: string;
  countryCode: string;
  employmentType: string;
  salary: number;
  hireDate: string;
}

// A random generator with a fixed start (mulberry32), so every run creates the same people.
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

export function generateEmployees(count: number, firstNames: string[], lastNames: string[]): SeedEmployee[] {
  const random = createRandom(42);
  const pick = <T>(items: T[]): T => items[Math.floor(random() * items.length)]!;

  return Array.from({ length: count }, (_, index) => {
    const first = pick(firstNames);
    const last = pick(lastNames);
    const job = pick(JOBS);
    const country = pick(COUNTRIES);
    const spread = 0.8 + random() * 0.4; // up to 20% below or above the typical salary
    return {
      fullName: `${first} ${last}`,
      email: `${first}.${last}.${index + 1}@example.com`.toLowerCase(), // the number keeps it unique
      jobTitle: job.title,
      department: job.department,
      countryCode: country.code,
      employmentType: random() < 0.9 ? 'full_time' : 'contract',
      salary: Math.round((job.usd * country.factor * spread) / country.roundTo) * country.roundTo,
      hireDate: new Date(FIRST_HIRE + Math.floor(random() * 4_000) * DAY).toISOString().slice(0, 10),
    };
  });
}
