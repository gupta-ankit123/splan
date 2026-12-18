/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Workspace packages are shipped as TypeScript source; transpile them.
  transpilePackages: [
    '@studypath/contracts',
    '@studypath/db',
    '@studypath/ai',
    '@studypath/core',
    '@studypath/queue',
  ],
  // Keep native/server-only deps out of the client/edge bundle.
  serverExternalPackages: ['postgres', 'bullmq', 'ioredis', '@anthropic-ai/sdk'],
  // Workspace packages use ESM `.js` import specifiers that point at `.ts`
  // sources (TS "Bundler" resolution). Teach webpack the same mapping.
  webpack(config) {
    config.resolve.extensionAlias = {
      ...(config.resolve.extensionAlias ?? {}),
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
    };
    return config;
  },
};

export default nextConfig;
