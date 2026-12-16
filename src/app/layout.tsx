import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CameoCreatine — Weighted Calisthenics & Skill Progression + AI Coach",
  description:
    "Track weighted calisthenics, master HSPU, Bar Muscle-Up, and Front Lever skill trees, visualize e1RM progression, and get structured Gemini AI coaching.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#080a0f] text-zinc-100 antialiased">
        {children}
      </body>
    </html>
  );
}
