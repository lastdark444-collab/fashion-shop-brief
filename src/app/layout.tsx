import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { brand } from "@/config/brand";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "cyrillic"],
});

export const metadata: Metadata = {
  title: { default: brand.name, template: `%s — ${brand.name}` },
  description: brand.description,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Клавиатура на телефоне уменьшает видимую область (dvh), а не перекрывает поля формы
  interactiveWidget: "resizes-content",
};

/** Корень: шрифт и тема. Шапка и подвал витрины — в (shop)/layout, у админки свой layout. */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={`${inter.variable} antialiased`}>
      <body className="flex min-h-svh flex-col">{children}</body>
    </html>
  );
}
