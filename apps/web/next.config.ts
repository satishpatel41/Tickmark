import type { NextConfig } from 'next';

const config: NextConfig = {
  // Workspace packages ship TypeScript source (ADR-0002).
  transpilePackages: ['@tickmark/domain', '@tickmark/market-data', '@tickmark/chart-engine'],
  reactStrictMode: true,
};

export default config;
