# Design decisions

1. **PostgreSQL, not SQLite.** Several API containers can share it. SQLite is one file on one machine.
2. **Salaries stay in the country's local currency.** Averages within a country then compare like with like.
3. **Delete hides an employee but keeps the record.** Payroll history usually has to be kept.
4. **Extra fields: email, department, employment type and hire date.** HR needs them to identify and group people.
