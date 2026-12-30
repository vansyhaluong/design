import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pdfkit", "exceljs"],
  outputFileTracingIncludes: {
    "/api/admin/reports": [
      "./node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf",
      "./node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf",
      "./public/images/logo-fit-tdc.png",
    ],
  },
  experimental: {
    // Bộ sưu tập gửi nhiều ảnh trong một request. Proxy mặc định chỉ giữ 10MB.
    proxyClientMaxBodySize: "80mb",
  },
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Keep the defaults and add intermediate widths for app screens, theme
    // covers and two-column gallery cards on high-density mobile displays.
    imageSizes: [32, 48, 64, 96, 128, 160, 256, 384, 432, 512],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cfjrjkrxfivexrzwaeaw.supabase.co",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "**.googleusercontent.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "i.ytimg.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "img.youtube.com",
        pathname: "/**",
      },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
