import type { Metadata } from "next";
import { PublicThemeProvider } from "./public-theme";
import PublicUsageTracker from "./public-usage-tracker";
export const metadata: Metadata = { title: "국제요정 · 글로벌 개인정보 동향", description: "글로벌 개인정보 보호 동향과 해외 법제 비교" };
export default function PublicLayout({children}: {children: React.ReactNode}) { return <PublicThemeProvider><PublicUsageTracker />{children}</PublicThemeProvider>; }
