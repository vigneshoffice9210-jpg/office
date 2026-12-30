import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "@fontsource/poppins/500.css";
import "@fontsource/poppins/700.css";
import "@fontsource/poppins/800.css";
import "@fontsource-variable/inter";
import "./globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: { default: "OfficeCrush: where careers meet connections", template: "%s | OfficeCrush" },
  description: "Dating for working professionals. Sign up with your work email, meet people outside your office, then chat or call.",
};
export const viewport: Viewport = { themeColor: "#ff2e88", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await headers(); // Render per request so scripts carry that request's CSP nonce.
  return <html lang="en" data-scroll-behavior="smooth"><body><Providers>{children}</Providers></body></html>;
}
