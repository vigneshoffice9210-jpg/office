import type { Metadata } from "next";
import { AppShell } from "@/components/shell";
export const metadata: Metadata = { title: "Members", robots: { index: false } };
export default function Layout({ children }: { children: React.ReactNode }) { return <AppShell>{children}</AppShell>; }
