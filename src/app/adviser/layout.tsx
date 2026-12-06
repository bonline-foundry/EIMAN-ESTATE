import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Honourable Adviser",
  description:
    "Prof. Dr. M Shamim Z Bosunia — former Dean of Civil Engineering at BUET, President of BACE, and structural expert behind the Padma Bridge and Karnaphuli Tunnel.",
  openGraph: {
    title: "Honourable Adviser | Eiman Estates Ltd.",
    description:
      "Prof. Dr. M Shamim Z Bosunia — former Dean of Civil Engineering at BUET, President of BACE, and structural expert behind the Padma Bridge and Karnaphuli Tunnel.",
    url: "https://velora.eimanestates.com/adviser",
    siteName: "Eiman Estates Ltd.",
    locale: "en_US",
    type: "website",
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
