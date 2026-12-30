import { SiteFooter, SiteHeader } from "@/components/site";
export default function Layout({ children }: { children: React.ReactNode }) { return <><SiteHeader />{children}<SiteFooter /></>; }
