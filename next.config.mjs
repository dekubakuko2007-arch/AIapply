const nextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // pdf-parse ships a native canvas worker; keep it out of Turbopack's ESM bundle.
  serverExternalPackages: ["pdf-parse"]
};
export default nextConfig;
