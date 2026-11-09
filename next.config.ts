import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@prisma/client", "bcryptjs"],
  // Forwarded browser logs are written to .next/dev/logs on every page load. In a OneDrive
  // folder the file watcher picks that write up as a change, which reloads the page and
  // writes another log line: an endless reload loop.
  logging: { browserToTerminal: false },
};

export default nextConfig;
