import { Redirect } from "expo-router";
import { Onboarding } from "@/components/pages";
import { useMe } from "@/lib/data";
import { signedIn } from "@/lib/session";
export default function Page() { const me = useMe(); if (!signedIn()) return <Redirect href="/login" />; return me.data?.onboarding === "done" ? <Redirect href="/discover" /> : <Onboarding />; }
