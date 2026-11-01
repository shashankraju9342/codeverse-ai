import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/courses", "/learning-paths", "/projects"],
      disallow: [
        "/admin",
        "/api",
        "/dashboard",
        "/learn",
        "/gate",
        "/settings",
        "/profile",
        "/certificate",
        "/verify",
        "/my-learning",
        "/notifications",
        "/ai-tutor",
      ],
    },
    sitemap: `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/sitemap.xml`,
  };
}
