import { Redirect } from "expo-router";
import { Welcome } from "@/components/welcome";
import { signedIn } from "@/lib/session";
export default function Page() { return signedIn() ? <Redirect href="/discover" /> : <Welcome />; }
