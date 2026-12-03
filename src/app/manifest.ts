import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MitiTask — BS Calendar & Tasks",
    short_name: "MitiTask",
    description: "Keep tasks in rhythm with the Bikram Sambat calendar.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#101317",
    theme_color: "#101317",
    icons: [
      { src: "/icon-light-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-light-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
