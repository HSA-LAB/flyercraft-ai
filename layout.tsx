import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FlyerCraft AI — promotional flyers for grocery stores",
  description:
    "Create professional promotional flyers in minutes. Built for grocery stores, supermarkets, and retail chains. No design skills needed.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
