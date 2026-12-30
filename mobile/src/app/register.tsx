import { useLocalSearchParams } from "expo-router";
import { Register } from "@/components/auth";
export default function Page() { const { email } = useLocalSearchParams<{ email?: string }>(); return <Register initialEmail={email ?? ""} />; }
