import { Redirect, Stack } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { CallProvider } from "@/components/calls";
import { RealtimeProvider } from "@/components/realtime";
import { MatchOverlay } from "@/components/shell";
import { Failed, Loading } from "@/components/ui";
import { listenForMatch, useMe, type MatchInfo } from "@/lib/data";
import { signedIn } from "@/lib/session";
import { C } from "@/lib/theme";

/** Everything behind the login: live messages, calls and matches work on every screen in here. */
export default function MemberLayout() {
  const me = useMe(), [match, setMatch] = useState<MatchInfo | null>(null);
  useEffect(() => listenForMatch(setMatch), []);
  if (!signedIn()) return <Redirect href="/login" />;
  if (!me.data) return <View style={{ flex: 1, justifyContent: "center", backgroundColor: C.app }}>{me.error ? <Failed error={me.error} retry={() => me.refetch()} /> : <Loading />}</View>;
  if (me.data.onboarding !== "done") return <Redirect href="/onboarding" />;
  return <RealtimeProvider><CallProvider><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.app } }} />{match && <MatchOverlay match={match} me={me.data} onClose={() => setMatch(null)} />}</CallProvider></RealtimeProvider>;
}
