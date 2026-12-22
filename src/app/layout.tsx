import { Suspense } from "react";
import type { Metadata } from "next";
import {
  Be_Vietnam_Pro,
  Dancing_Script,
  JetBrains_Mono,
  Lora,
  Mona_Sans,
  Pacifico,
} from "next/font/google";
import { Header } from "@/components/layout/Header";
import "./globals.css";
import "@/components/shared/GalleryTheme.css";

const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-be-vietnam-pro",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const schoolName = Lora({
  variable: "--font-lora",
  subsets: ["latin", "vietnamese"],
  weight: "600",
  display: "swap",
});

const brandCalligraphy = Dancing_Script({
  variable: "--font-brand-calligraphy",
  subsets: ["latin", "vietnamese"],
  weight: ["600", "700"],
  display: "swap",
});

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
  title: "Trường Cao Đẳng Công Nghệ Thủ Đức — Triển lãm Đồ họa Sinh viên",
  description:
    "Không gian trưng bày và bình chọn các tác phẩm thiết kế đồ họa sinh viên Khoa Công nghệ Thông tin, Trường Cao Đẳng Công Nghệ Thủ Đức.",
  icons: {
    icon: "/images/logo-fit-tdc.png",
    apple: "/images/logo-fit-tdc.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${monaSans.variable} ${beVietnamPro.variable} ${schoolName.variable} ${brandCalligraphy.variable} ${jetbrainsMono.variable} ${brandScript.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: `
          try {
            if (localStorage.getItem('tdc.home.theme') === 'dark') {
              document.documentElement.dataset.galleryTheme = 'dark';
            }
          } catch {}
        ` }} />
      </head>
      <body className="min-h-full flex flex-col">
        <Suspense fallback={null}>
          <Header />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
