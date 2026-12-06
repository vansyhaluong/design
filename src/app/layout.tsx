import type { Metadata } from "next";
import {
  Geist,
  Geist_Mono,
  Pacifico,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { Header } from "@/components/layout/Header";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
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
      className={`${geistSans.variable} ${geistMono.variable} ${plusJakartaSans.variable} ${brandScript.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Header />
        {children}
      </body>
    </html>
  );
}
