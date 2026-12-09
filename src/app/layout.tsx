import { Suspense } from "react";
import type { Metadata } from "next";
import {
  JetBrains_Mono,
  Mona_Sans,
  Pacifico,
} from "next/font/google";
import { Header } from "@/components/layout/Header";
import "./globals.css";

const monaSans = Mona_Sans({
  variable: "--font-mona-sans",
  subsets: ["latin", "vietnamese"],
  axes: ["wdth"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const brandScript = Pacifico({
  variable: "--font-brand-script",
  subsets: ["latin", "vietnamese"],
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Đồ Họa TDC — Triển lãm Đồ họa Sinh viên",
  description:
    "Không gian trưng bày và bình chọn các tác phẩm thiết kế đồ họa sinh viên Đồ Họa TDC.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${monaSans.variable} ${jetbrainsMono.variable} ${brandScript.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Suspense fallback={null}>
          <Header />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
