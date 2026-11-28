import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Varnelo Galleria — Luxury Multi-Variant Shopping Mall",
  description:
    "Production-ready luxury multi-brand e-commerce shopping mall storefront powered by Algolia search and instant merchandising.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Playfair+Display:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-[#F9F8F6] text-[#14181F] min-h-screen selection:bg-[#0F5C4C] selection:text-white">
        {children}
      </body>
    </html>
  );
}
