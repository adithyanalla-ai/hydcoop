const dev = process.env.NODE_ENV !== "production";
// Private files are served through short-lived signed URLs on the Supabase project, so images may load from it.
const storage = process.env.NEXT_PUBLIC_SUPABASE_URL ? ` ${new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin}` : "";
const csp = [
  "default-src 'self'", `img-src 'self' data: blob:${storage}`, "style-src 'self' 'unsafe-inline'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`, "font-src 'self'",
  `media-src 'self'${storage}${process.env.MEDIA_ORIGIN ? ` ${new URL(process.env.MEDIA_ORIGIN).origin}` : ""}`,
  "connect-src 'self'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'",
].join("; ");
const noStore = [{ key: "Cache-Control", value: "private, no-store" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }];
/** @type {import('next').NextConfig} */
export default {
  poweredByHeader: false,
  serverExternalPackages: ["exceljs", "@electric-sql/pglite"],
  // Demo mode reads the migrations at runtime, so they must ship with the server functions.
  outputFileTracingIncludes: { "/**": ["./supabase/**/*.sql", "./public/brand/logo-full.png", "./node_modules/@electric-sql/pglite/dist/**"] },
  async redirects() {
    const r = (source, destination) => ({ source, destination, permanent: false });
    return [
      r("/login", "/member/login"), r("/activate", "/member/forgot-password#activation"), r("/staff-login", "/admin/login"), r("/member", "/member/dashboard"),
      r("/leadership", "/board"), r("/leadership/:id", "/board"), r("/directors", "/board"), r("/committee", "/board"),
      r("/member/services", "/member/grievances"), r("/member/services/:path*", "/member/grievances"), r("/member/help", "/member/grievances"),
      r("/member/savings", "/member/accounts"), r("/member/savings/:type", "/member/accounts/:type"), r("/member/surety", "/member/sureties"),
      r("/member/announcements", "/member/notifications"), r("/member/verify", "/member/grievances/new?category=Bank%20Details%20Correction"), r("/member/directory", "/member/dashboard"),
      r("/staff", "/admin/dashboard"), r("/staff/members", "/admin/members"), r("/staff/members/:path*", "/admin/members"), r("/staff/requests", "/admin/grievances"),
      r("/staff/loans", "/admin/loans"), r("/staff/demand", "/admin/recoveries"), r("/staff/imports", "/admin/imports"), r("/staff/reports", "/admin/reports"),
      r("/staff/correspondence", "/admin/correspondence"), r("/staff/:path*", "/admin/dashboard"),
      r("/management", "/admin/dashboard"), r("/management/audit", "/admin/audit-logs"), r("/management/access", "/admin/users"),
      r("/cms", "/admin/content"), r("/cms/:path*", "/admin/content"), r("/admin", "/admin/dashboard"),
    ];
  },
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  async headers() {
    return [
      { source: "/:path*", headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
      ] },
      ...["/member", "/admin", "/verify", "/api"].map((p) => ({ source: `${p}/:path*`, headers: noStore })),
      // The review screen frames a scan from this site only; the file itself may run nothing.
      { source: "/api/documents/:path*", headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'self'" }, { key: "X-Frame-Options", value: "SAMEORIGIN" }] },
    ];
  },
};
