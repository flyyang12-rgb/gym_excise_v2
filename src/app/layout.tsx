import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "健身小助手",
  description: "给晚间训练者的中文健身网站。选择增肌或减脂目标，按周计划查看动作、教学和组次，完成后逐项打卡。",
  icons: {
    icon: "/images/favicon.svg",
  },
  appleWebApp: {
    capable: true,
    title: "健身小助手",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#ebe4d8",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
