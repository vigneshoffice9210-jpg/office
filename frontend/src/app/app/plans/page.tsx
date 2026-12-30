import { PlansPage } from "@/components/plans";
export const metadata = { title: "Plans" };
export default async function Page({ searchParams }: { searchParams: Promise<{ payment?: string; test?: string }> }) { const q = await searchParams; return <PlansPage returned={String(q.payment ?? "")} testing={String(q.test ?? "")} />; }
