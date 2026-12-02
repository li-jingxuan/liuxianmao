import type { Metadata } from "next";
import type React from "react";
import type { ReactNode } from "react";
import { sitePath } from "../lib/site-path";
import { AppProviders } from "./providers";
import "@liuxianmao/lxm-editor-react/styles.css";
import "./globals.scss";

export const metadata: Metadata = {
  title: "六线猫",
  description: "六线猫吉他学习与曲谱编辑工作台",
  icons: {
    icon: [16, 32, 48].map((size) => ({
      url: sitePath(`/assets/brand/liuxianmao-${size}.png`),
      sizes: `${size}x${size}`,
      type: "image/png",
    })),
    apple: { url: sitePath("/assets/brand/liuxianmao-180.png"), sizes: "180x180" },
  },
};

interface RootLayoutProps {
  children: ReactNode;
}

// 根布局负责注入全局 HTML 结构，页面级内容保持在各自 route 中维护。
const RootLayout: React.FC<RootLayoutProps> = ({ children }) => {
  // 沉浸式翻译等扩展可能在 React 接管页面前给 <html> 添加属性。
  // 仅忽略根元素自身的水合差异，子元素仍由 React 正常校验。
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
};

export default RootLayout;
