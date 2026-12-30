import { RegisterForm } from "@/components/auth";
export const metadata = { title: "Join" };
export default async function Page({ searchParams }: { searchParams: Promise<{ email?: string | string[] }> }) { const { email } = await searchParams; return <RegisterForm initialEmail={typeof email === "string" ? email.slice(0, 320) : ""} />; }
