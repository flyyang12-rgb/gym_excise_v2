import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 手机宽度下，开发浮标会挡住底栏的第一个入口。
  devIndicators: false,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
