import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "이음",
  description: "학원 수업을 학생의 복습 습관으로 이어주는 AI 학습코치",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
