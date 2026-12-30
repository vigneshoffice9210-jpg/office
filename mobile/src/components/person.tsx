import { useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { BadgeCheck, Briefcase, MapPin } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { REPORT_REASONS } from "@shared/options";
import type { ProfileCard } from "@shared/types";
import { api, photoPath, source } from "@/lib/api";
import { C } from "@/lib/theme";
import { Alert, Btn, Chips, Dialog, Field, H, Input, Link, Row, Switch, T, toast, useAction } from "./ui";

/** A member card is an office pass: the slot is where the lanyard clips on. */
export const Pass = ({ children, style }: { children?: React.ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[{ borderRadius: 30, backgroundColor: C.ink, shadowColor: "#5a002d", shadowOpacity: .4, shadowRadius: 22, shadowOffset: { width: 0, height: 18 }, elevation: 10 }, style]}><View style={{ flex: 1, borderRadius: 30, overflow: "hidden" }}>{children}<View pointerEvents="none" style={{ position: "absolute", top: 16, alignSelf: "center", width: 68, height: 13, borderRadius: 9, backgroundColor: C.paper, borderTopWidth: 2, borderColor: "#aaa" }} /></View></View>;

export function PassPhoto({ p, children }: { p: ProfileCard; children?: React.ReactNode }) {
  const [i, setI] = useState(0), n = p.photos.length, path = photoPath(p.photos[Math.min(i, n - 1)]);
  const side = (l: boolean) => <Pressable accessibilityRole="button" accessibilityLabel={l ? "Previous photo" : "Next photo"} onPress={() => setI((i + (l ? n - 1 : 1)) % n)} style={{ position: "absolute", top: 0, bottom: 0, [l ? "left" : "right"]: 0, width: "33%" }} />;
  return <View style={{ flex: 1, backgroundColor: C.pinkMid }}>{path && <Image source={source(path)} cachePolicy="memory" contentFit="cover" transition={120} accessibilityLabel={`${p.displayName}, photo ${i + 1} of ${n}`} style={StyleSheet.absoluteFill} />}
    {n > 1 && <>{side(true)}{side(false)}<View pointerEvents="none" style={{ position: "absolute", top: 40, left: 24, right: 24, flexDirection: "row", gap: 6 }}>{p.photos.map((x, k) => <View key={x} style={{ flex: 1, height: 6, borderRadius: 3, borderWidth: StyleSheet.hairlineWidth, borderColor: "rgba(0,0,0,.4)", backgroundColor: k === i ? C.paper : "rgba(255,255,255,.45)" }} />)}</View></>}
    {children}</View>;
}
export function PersonDetails({ p }: { p: ProfileCard }) {
  const work = [p.designation, p.profession].filter(Boolean).join(", ");
  const fact = (Icon: typeof MapPin, text: string) => <Row style={{ alignItems: "flex-start" }}><Icon size={20} color={C.ink} style={{ marginTop: 2 }} /><T style={{ flex: 1 }}>{text}</T></Row>;
  return <View style={{ gap: 24 }}>
    <View style={{ gap: 10 }}>{work ? fact(Briefcase, work) : null}{fact(MapPin, [p.city, p.country].filter(Boolean).join(", "))}{fact(BadgeCheck, p.isDemo ? "Example profile, not a real person" : "Opened a work mailbox when they joined")}</View>
    {!!p.bio && <T size={18}>{p.bio}</T>}
    <View><H size={18}>Looking for</H><T color={C.mute} style={{ marginTop: 4 }}>{p.intention}</T></View>
    <View><H size={18}>Interests</H><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 }}>{p.interests.map((x) => <View key={x} style={{ borderRadius: 99, paddingHorizontal: 14, paddingVertical: 6, backgroundColor: p.sharedInterests.includes(x) ? C.pink : C.pinkSoft }}><T w={500} size={15}>{x}</T></View>)}</View>
      {p.sharedInterests.length > 0 && <T size={14} color={C.mute} style={{ marginTop: 8 }}>You share the ones in bright pink.</T>}</View>
    {p.more.length > 0 && <View><H size={18}>More about {p.displayName}</H><View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 8, rowGap: 12 }}>{p.more.map((x) => <View key={x.label} style={{ width: "50%", paddingRight: 16 }}><T size={14} color={C.mute}>{x.label}</T><T w={500}>{x.value}</T></View>)}</View></View>}
    {p.languages.length > 0 && <View><H size={18}>Speaks</H><T color={C.mute} style={{ marginTop: 4 }}>{p.languages.join(", ")}</T></View>}
  </View>;
}
export function SafetyActions({ person, conversationId, onGone }: { person: { id: string; displayName: string }; conversationId?: string; onGone: () => void }) {
  const [open, setOpen] = useState<"block" | "report" | null>(null), [reason, setReason] = useState<string[]>([]), [description, setDescription] = useState(""), [attach, setAttach] = useState(false), [alsoBlock, setAlsoBlock] = useState(true);
  const { busy, error, run } = useAction(), qc = useQueryClient(), close = () => setOpen(null), name = person.displayName;
  const gone = (text: string, left: boolean) => { close(); toast(text); if (left) { void qc.invalidateQueries(); onGone(); } };
  return <><Link onPress={() => setOpen("block")}>Block</Link><Link onPress={() => setOpen("report")}>Report</Link>
    <Dialog open={open === "block"} onClose={close} title={`Block ${name}?`} footer={<><Btn style={{ flex: 1, paddingHorizontal: 12 }} busy={busy} onPress={() => run(async () => { await api("/blocks", { body: { profileId: person.id } }); gone(`${name} is blocked`, true); })}>{`Block ${name}`}</Btn><Btn style={{ flex: 1 }} tone="line" onPress={close}>Keep</Btn></>}><T>You won't see each other anywhere on OfficeCrush, and any chat between you closes. They aren't told.</T>{error && <View style={{ marginTop: 16 }}><Alert>{error.message}</Alert></View>}</Dialog>
    <Dialog open={open === "report"} onClose={close} title={`Report ${name}`} footer={<Btn style={{ flex: 1 }} busy={busy} disabled={!reason.length} onPress={() => run(async () => { await api("/reports", { body: { profileId: person.id, reason: reason[0], description, conversationId, includeMessages: attach, alsoBlock } }); gone("Report sent. A moderator will review it.", alsoBlock); })}>Send report</Btn>}><View style={{ gap: 20 }}>
      <Chips label="What happened?" options={REPORT_REASONS} value={reason as any} onChange={setReason} max={1} />
      <Field label="Details" hint="Optional. Only moderators read this."><Input accessibilityLabel="Details" multiline maxLength={1000} value={description} onChangeText={setDescription} /></Field>
      {conversationId && <Switch label="Attach our last 20 messages" hint="Moderators can't see your chat otherwise." checked={attach} onChange={setAttach} />}
      <Switch label={`Also block ${name}`} checked={alsoBlock} onChange={setAlsoBlock} />{error && <Alert>{error.message}</Alert>}</View></Dialog></>;
}
