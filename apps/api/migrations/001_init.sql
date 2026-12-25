CREATE TABLE countries (
  code     char(2)       PRIMARY KEY,
  name     text          NOT NULL UNIQUE,
  currency char(3)       NOT NULL,
  usd_rate numeric(12,6) NOT NULL CHECK (usd_rate > 0) -- fixed rate, only for comparing countries
);

INSERT INTO countries (code, name, currency, usd_rate) VALUES
  ('AU', 'Australia',      'AUD', 0.66),
  ('BR', 'Brazil',         'BRL', 0.18),
  ('CA', 'Canada',         'CAD', 0.73),
  ('DE', 'Germany',        'EUR', 1.10),
  ('FR', 'France',         'EUR', 1.10),
  ('GB', 'United Kingdom', 'GBP', 1.28),
  ('IN', 'India',          'INR', 0.0118),
  ('JP', 'Japan',          'JPY', 0.0067),
  ('SG', 'Singapore',      'SGD', 0.75),
  ('US', 'United States',  'USD', 1);

CREATE TABLE employees (
  id              bigint        GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  full_name       text          NOT NULL,
  email           text          NOT NULL,
  job_title       text          NOT NULL,
  department      text          NOT NULL,
  country_code    char(2)       NOT NULL REFERENCES countries (code),
  employment_type text          NOT NULL CHECK (employment_type IN ('full_time', 'part_time', 'contract')),
  salary          numeric(14,2) NOT NULL CHECK (salary > 0), -- yearly, in the country's currency
  hire_date       date          NOT NULL,
  version         integer       NOT NULL DEFAULT 1,
  created_at      timestamptz   NOT NULL DEFAULT now(),
  updated_at      timestamptz   NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);

CREATE UNIQUE INDEX employees_email_key ON employees (lower(email)) WHERE deleted_at IS NULL;
CREATE INDEX employees_insights_idx ON employees (country_code, job_title, salary) WHERE deleted_at IS NULL;
