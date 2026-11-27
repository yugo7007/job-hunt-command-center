/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["ai-engine", "job-scanner", "telegram-bot", "gmail-client", "pdf-generator"],
};

export default nextConfig;
