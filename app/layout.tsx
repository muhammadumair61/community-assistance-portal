import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Community Assistance Portal",
  description: "Submit and manage community assistance requests securely."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
