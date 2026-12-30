import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  turbopack: {
    root: path.join(__dirname),
  },
  async redirects() {
    return [
      {
        source: "/swdsurvey",
        destination: "https://forms.gle/uqCg51i8JVZ7ej8r7",
        permanent: false,
      },
      // The landing page used to live here; it is now the home page.
      { source: "/club", destination: "/", permanent: false },
      // Where the current voting page was tried out before it moved to /vote.
      { source: "/vote/new", destination: "/vote", permanent: false },
      // Where voting for several films was tried out.
      { source: "/vote/demo", destination: "/vote", permanent: false },
    ];
  },
  // The club's landing page is a single static file in public/club/, served as the home page.
  // The ballot lives at /vote (src/app/vote/page.tsx).
  async rewrites() {
    return [
      { source: "/", destination: "/club/index.html" },
      // The previous landing page, kept for reference.
      { source: "/old", destination: "/club/old.html" },
    ];
  },
};

export default nextConfig;
