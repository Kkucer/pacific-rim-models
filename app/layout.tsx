import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "暴风赤红 | PPDC 机体档案 07",
  description: "近距离检视中国第四代猎人机甲暴风赤红。交互式三维模型、结构档案与涂装细节。",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
