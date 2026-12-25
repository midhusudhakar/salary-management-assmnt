import path from 'node:path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'standalone', // a small self-contained server, for the Docker image later
  outputFileTracingRoot: path.join(__dirname, '../..'),
};

export default config;
