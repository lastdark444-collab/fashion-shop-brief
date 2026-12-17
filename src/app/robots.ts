import type { MetadataRoute } from "next";

/** Админка и API не индексируются (ТЗ 6.1). */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] },
  };
}
