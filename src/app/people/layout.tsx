import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Our People",
  description:
    "Eiman Estates is governed by industry dignitaries whose collective experience and judgement guide every investment partnership.",
  openGraph: {
    title: "Our People | Eiman Estates Ltd.",
    description:
      "Eiman Estates is governed by industry dignitaries whose collective experience and judgement guide every investment partnership.",
    url: "https://velora.eimanestates.com/people",
    siteName: "Eiman Estates Ltd.",
    locale: "en_US",
    type: "website",
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
