import { app } from './app.js';

const port = Number(process.env.PORT ?? 4000);
const server = app.listen(port, () => console.log(`API on http://localhost:${port}`));

// On shutdown, finish running requests before stopping.
process.on('SIGTERM', () => server.close());
