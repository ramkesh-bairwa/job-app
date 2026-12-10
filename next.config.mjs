/** @type {import('next').NextConfig} */
const nextConfig = {
  // imapflow uses Node APIs; keep it out of the bundle
  serverExternalPackages: ["imapflow"],
  poweredByHeader: false,
};
export default nextConfig;
