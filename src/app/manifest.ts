import type { MetadataRoute } from "next";

/** Lets the app be added to a phone's home screen and open full-screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Atelier — Wardrobe",
    short_name: "Atelier",
    description: "Digitise your wardrobe, build outfits from what you own, and buy with intent.",
    start_url: "/",
    display: "standalone",
    background_color: "#121212",
    theme_color: "#121212",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
