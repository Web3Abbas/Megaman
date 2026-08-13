/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // MetaMask SDK (pulled in by wagmi's default connectors) references
  // optional React Native deps that don't exist in a web build.
  webpack: (config) => {
    config.externals.push('pino-pretty', 'lokijs', 'encoding', /^@x402\//);
    return config;
  },
};

export default nextConfig;
