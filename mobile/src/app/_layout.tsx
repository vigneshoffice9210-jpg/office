import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from "@expo-google-fonts/inter";
import { Poppins_700Bold, Poppins_800ExtraBold } from "@expo-google-fonts/poppins";
import { focusManager, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { router, SplashScreen, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { AppState, Platform, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { ReducedMotionConfig, ReduceMotion } from "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { PortalHost } from "@/components/portal";
import { Btn, Empty, Toasts } from "@/components/ui";
import { ApiFailure } from "@/lib/api";
import { forget, loadSession, signedIn } from "@/lib/session";
import { C } from "@/lib/theme";

void SplashScreen.preventAutoHideAsync();
const client = new QueryClient({
  defaultOptions: { queries: { staleTime: 15_000, retry: (n, e) => n < 2 && !(e instanceof ApiFailure && e.status >= 400 && e.status < 500) } },
  // The login ended: it expired, was logged out from another device, or the account was suspended.
  queryCache: new QueryCache({ onError: (e) => { if (e instanceof ApiFailure && e.status === 401 && signedIn()) void forget().then(() => { client.clear(); if (router.canDismiss()) router.dismissAll(); router.replace("/login"); }); } }),
});
if (Platform.OS !== "web") AppState.addEventListener("change", (s) => focusManager.setFocused(s === "active"));

export function ErrorBoundary({ retry }: { error: Error; retry: () => Promise<void> }) {
  return <View style={{ flex: 1, justifyContent: "center", backgroundColor: C.paper }}><Empty title="Something broke" action={<Btn onPress={() => void retry()}>Try again</Btn>}>Your messages and matches are safe.</Empty></View>;
}
export default function Root() {
  const [fonts, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Poppins_700Bold, Poppins_800ExtraBold }), [session, setSession] = useState(false), ready = session && (fonts || !!fontError);
  useEffect(() => { void loadSession().finally(() => setSession(true)); }, []);
  useEffect(() => { if (ready) void SplashScreen.hideAsync(); }, [ready]);
  if (!ready) return null;
  return <GestureHandlerRootView style={{ flex: 1 }}><SafeAreaProvider><KeyboardProvider><QueryClientProvider client={client}><ReducedMotionConfig mode={ReduceMotion.System} /><StatusBar style="dark" /><PortalHost><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.paper } }} /><Toasts /></PortalHost></QueryClientProvider></KeyboardProvider></SafeAreaProvider></GestureHandlerRootView>;
}
