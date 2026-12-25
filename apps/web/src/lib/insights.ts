export interface Stats {
  headcount: number;
  min: number;
  max: number;
  average: number;
  median: number;
}

export interface CountryStats extends Stats {
  code: string;
  name: string;
  currency: string;
  payrollUsd: number;
}

export interface JobTitleStats extends Stats {
  jobTitle: string;
}

export interface PayGap {
  id: number;
  fullName: string;
  jobTitle: string;
  countryName: string;
  currency: string;
  salary: number;
  peerMedian: number;
  gapPercent: number;
}
