import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // La app se usa con `next dev`: el indicador en reposo tapaba el pie de las slides y el botón Guardar.
  // Los errores siguen saliendo.
  devIndicators: false,
  turbopack: {
    // Fija la raíz aquí aunque haya otro package-lock.json en una carpeta superior.
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
