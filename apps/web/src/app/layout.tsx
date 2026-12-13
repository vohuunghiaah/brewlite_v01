import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Lora, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import "./storefront.css";

const lora = Lora({
  variable: "--font-brew-display",
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta-sans",
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "BrewLite | Cà phê & đồ uống",
  description: "Đặt cà phê và đồ uống yêu thích tại BrewLite.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body className={[plusJakartaSans.variable, lora.variable].join(" ")}>
        {children}
      </body>
    </html>
  );
}
