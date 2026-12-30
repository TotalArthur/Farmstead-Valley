import type { NextConfig } from 'next';
// A static export runs on Firebase Hosting now and inside a Capacitor shell later.
const config: NextConfig = { output: 'export', images: { unoptimized: true }, reactStrictMode: false };
export default config;
