import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://kakeibo-fullstack.vercel.app"),
  title: "家計管理アプリ",
  description:
    "収入と支出を記録して、カテゴリ別の円グラフで確認できる家計管理アプリ（Next.js フルスタック版）",
  openGraph: {
    title: "家計管理アプリ",
    description: "毎日ラクラク快適！収支管理アプリ",
    url: "https://kakeibo-fullstack.vercel.app",
    siteName: "家計管理アプリ",
    images: [
      {
        url: "/ogp.png",
        width: 1200,
        height: 630,
        alt: "家計管理アプリ",
      },
    ],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "家計管理アプリ",
    description: "毎日ラクラク快適！収支管理アプリ",
    images: ["/ogp.png"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ja"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {/* おしゃれな無料Webフォント（Google Fonts） */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Klee+One:wght@400;600&family=Shippori+Mincho:wght@500;700&family=Zen+Kaku+Gothic+New:wght@400;500;700;900&family=Zen+Maru+Gothic:wght@400;500;700;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#f5f5f7] text-neutral-900">
        {children}
      </body>
    </html>
  );
}
