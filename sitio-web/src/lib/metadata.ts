import type { Metadata } from "next";

export function crearMetadataOpenGraph(title: string, description: string, url: string): Metadata {
  return {
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: "FIUBA Reviews",
      locale: "es_AR",
      url,
      title,
      description
    },
    twitter: { card: "summary_large_image", title, description }
  };
}
