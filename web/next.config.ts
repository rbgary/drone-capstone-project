// This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). /app/manual redirects to Live: browser manual flight never connected.
// This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). /projects/<slug> now redirects to the home page; the project write-ups are retired.
// This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). /team and /team/<slug> now redirect to the home page, since the Team page was removed.
// This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5, Anthropic, 2026). The Apps and Gallery pages were removed.

import type { NextConfig } from "next";

// Portfolio images are served from this project's Supabase storage bucket.
const supabaseHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
  } catch {
    return "tmswmgwomoabvftdreeb.supabase.co";
  }
})();

const nextConfig: NextConfig = {
  // BlockNote's server renderer pulls in a DOM implementation that must not be
  // bundled (copied from ../doctor-portfolio).
  serverExternalPackages: ["@blocknote/server-util"],
  experimental: {
    // Server Actions are capped at 1 MB by default, and a write-up saves as
    // one action. A page pasted from a word processor arrives with its images
    // inline, blows past that, and the action is rejected before it reaches
    // the database — which is what an operator hit on 2026-09-21. The editor
    // now uploads pasted images (components/editor/BlockEditor.tsx), so a
    // document should stay small; this is headroom for the moment between the
    // paste and the upload finishing, not a licence to store images in prose.
    serverActions: { bodySizeLimit: "4mb" },
  },
  // The Apps and Gallery pages were removed on 2026-12-05: Apps had nothing to
  // download and repeated Set up; the gallery was mostly placeholder photos.
  // Old links land somewhere real instead of a 404. The albums stay in the database.
  async redirects() {
    return [
      // The Projects list repeated the home page's six parts (2026-12-05).
      { source: "/projects", destination: "/", permanent: false },
      // Browser manual flight never connected (the agent serves /ws/live, not /ws/manual);
      // hidden 2026-12-09 — see components/operator/SectionSwitch.tsx.
      { source: "/app/manual", destination: "/app/live", permanent: false },
      // The project write-ups (user stories, owners, sprint status) were class
      // planning, not the product, and out of date; retired 2026-12-09. Their code
      // (app/(public)/projects/[slug]) and /admin/projects remain; with more time to
      // test, delete them together. This redirect sends the old addresses home.
      // Page names only (no dot), so the cover photos in public/projects/ still load.
      { source: "/projects/:slug([a-z0-9-]+)", destination: "/", permanent: false },
      // The Team page was removed on 2026-12-09 (members have had no page of their
      // own since 2026-12-05); its old links land on the home page.
      { source: "/team", destination: "/", permanent: false },
      { source: "/team/:slug", destination: "/", permanent: false },
      { source: "/apps", destination: "/setup", permanent: false },
      { source: "/apps/:slug", destination: "/setup/:slug", permanent: false },
      { source: "/gallery", destination: "/", permanent: false },
      { source: "/gallery/:slug", destination: "/", permanent: false },
      { source: "/admin/gallery", destination: "/admin", permanent: false },
      { source: "/admin/gallery/:id", destination: "/admin", permanent: false },
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" },
      // Video poster frames for the gallery, removed 2026-12-05. Nothing uses this now.
      { protocol: "https", hostname: "i.ytimg.com", pathname: "/vi/**" },
    ],
  },
};

export default nextConfig;
