// Healthy means: the API can reach its database, and in production the website answers too.
// In development a mistake in one page should not mark the whole container as unhealthy.
const urls = ['http://127.0.0.1:4000/readyz'];
if (process.env.APP_ENV !== 'development') urls.push('http://127.0.0.1:3000/employees');
const answers = await Promise.all(urls.map((url) => fetch(url).then((response) => response.ok, () => false)));
process.exit(answers.every(Boolean) ? 0 : 1);
