-- One row when an employee starts, and one for every change of salary. Rows are never edited.
CREATE TABLE salary_changes (
  id          bigint        GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  employee_id bigint        NOT NULL REFERENCES employees (id) ON DELETE CASCADE,
  salary      numeric(14,2) NOT NULL,
  currency    char(3)       NOT NULL, -- kept here, because an employee can move to another country
  reason      text          NOT NULL,
  changed_at  timestamptz   NOT NULL DEFAULT now()
);
CREATE INDEX salary_changes_employee_idx ON salary_changes (employee_id, id);

-- Employees who are already in the database get their first row now.
INSERT INTO salary_changes (employee_id, salary, currency, reason, changed_at)
SELECT e.id, e.salary, c.currency, 'Starting salary', e.hire_date
FROM employees e JOIN countries c ON c.code = e.country_code;
