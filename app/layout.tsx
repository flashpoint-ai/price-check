import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Price Check: test your prices with buyers before you launch",
  description: "Find the price range buyers accept and the tier they'd pick, through the Flashpoint MCP.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
