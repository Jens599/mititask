import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MitiTask — BS Calendar & Tasks",
    short_name: "MitiTask",
    description: "Keep tasks in rhythm with the Bikram Sambat calendar.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#0b0f14",
    theme_color: "#0b0f14",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
