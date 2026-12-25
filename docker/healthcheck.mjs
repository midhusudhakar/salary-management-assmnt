// Healthy means: the API can reach its database, and in production the website answers too.
// Checks only what runs in this container. A worker that stops also stops its container.
const checks = { api: 'http://127.0.0.1:4000/readyz', web: 'http://127.0.0.1:3000/employees' };
const role = process.env.APP_ROLE || 'all';
// In development a mistake in one page should not mark the whole container as unhealthy.
if (role === 'all' && process.env.APP_ENV === 'development') delete checks.web;
const urls = role === 'all' ? Object.values(checks) : [checks[role]].filter(Boolean);
const answers = await Promise.all(urls.map((url) => fetch(url).then((response) => response.ok, () => false)));
process.exit(answers.every(Boolean) ? 0 : 1);
