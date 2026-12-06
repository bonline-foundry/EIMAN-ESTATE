import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Environment",
  description:
    "Velora Inani is built on green practices, smart energy management, water conservation strategies, and responsible waste management — sustainable luxury by design.",
  openGraph: {
    title: "Environment | Eiman Estates Ltd.",
    description:
      "Velora Inani is built on green practices, smart energy management, water conservation strategies, and responsible waste management — sustainable luxury by design.",
    url: "https://velora.eimanestates.com/environment",
    siteName: "Eiman Estates Ltd.",
    locale: "en_US",
    type: "website",
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
