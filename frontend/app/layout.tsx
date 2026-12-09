import type { Metadata } from "next";
import { Noto_Sans_KR } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";

import { HeaderAccount } from "./header-account";
import "./globals.css";

const notoSansKR = Noto_Sans_KR({
  variable: "--font-noto-sans-kr",
  weight: ["400", "500", "700"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "COMMUNITY",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${notoSansKR.variable} h-full antialiased`}>
      <body className="min-h-full bg-canvas font-sans text-md text-ink break-keep">
        <header className="border-b border-line bg-surface">
          <div className="mx-auto flex h-18 max-w-content items-center justify-between gap-4 px-10">
            <Link href="/" className="text-xl font-bold tracking-wider text-ink no-underline">
              COMMUNITY
            </Link>
            {/* 쿠키를 읽으므로 요청 때 그린다(cacheComponents). */}
            <Suspense>
              <HeaderAccount />
            </Suspense>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
