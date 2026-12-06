import type { Metadata } from "next";
import { Noto_Sans_KR } from "next/font/google";
import Link from "next/link";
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
          {/* 로그인, 회원가입 버튼 자리는 로그인 기능에서 채운다(plan.md 1절). */}
          <div className="mx-auto flex h-18 max-w-content items-center justify-between gap-4 px-10">
            <Link href="/" className="text-xl font-bold tracking-wider text-ink no-underline">
              COMMUNITY
            </Link>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
