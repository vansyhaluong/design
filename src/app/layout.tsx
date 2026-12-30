import { AssistantSessionProvider } from "@/components/home/AssistantSession";
import { Suspense } from "react";
import type { Metadata } from "next";
import {
  Be_Vietnam_Pro,
  Dancing_Script,
  Geist,
  JetBrains_Mono,
  Mona_Sans,
  Pacifico,
} from "next/font/google";
import { Header } from "@/components/layout/Header";
import "./globals.css";
import "@/components/shared/GalleryTheme.css";

const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-be-vietnam-pro",
  preload: false,
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

const brandCalligraphy = Dancing_Script({
  variable: "--font-brand-calligraphy",
  preload: false,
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
  preload: false,
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const brandScript = Pacifico({
  variable: "--font-brand-script",
  preload: false,
  subsets: ["latin", "vietnamese"],
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Trường Cao Đẳng Công Nghệ Thủ Đức — Triển lãm sinh viên",
  description:
    "Không gian trưng bày và bình chọn tác phẩm, dự án của sinh viên các khoa tại Trường Cao Đẳng Công Nghệ Thủ Đức.",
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
      className={`${monaSans.variable} ${beVietnamPro.variable} ${geist.variable} ${brandCalligraphy.variable} ${jetbrainsMono.variable} ${brandScript.variable} h-full antialiased`}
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
        <AssistantSessionProvider>{children}</AssistantSessionProvider>
      </body>
    </html>
  );
}
