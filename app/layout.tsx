import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Deception Challenge — Policy Decision Engine",
  description:
    "A decision engine that distinguishes a valid request from a persuasive but unsupported claim. Only verified records decide.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
