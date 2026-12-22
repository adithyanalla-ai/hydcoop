import type { MetadataRoute } from "next";
/** Installable, deliberately without a service worker: no member data is ever cached offline. */
export default function manifest(): MetadataRoute.Manifest {
  return { name: "City Police Co-op. Credit Society", short_name: "CPCCS", start_url: "/member", display: "standalone", background_color: "#FFF9EC", theme_color: "#086B3B",
    icons: [192, 512].map((n) => ({ src: `/brand/icon-${n}.png`, sizes: `${n}x${n}`, type: "image/png" })) };
}
