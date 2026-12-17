import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Только WebP: AVIF превращает почти белый студийный фон hero в заметные блоки.
    formats: ["image/webp"],
    // 90 — для hero: при 75 на светлом фоне видны артефакты сжатия.
    qualities: [75, 90],
  },
};

export default nextConfig;
