import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { ChevronRight, Eye } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeOut, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { dayOf } from "@shared/plans";
import type { ProfileCard } from "@shared/types";
import { api, whenOf } from "@/lib/api";
import { keepQuota, leave, openSite, showMatch, useBilling, useLikes, useMe } from "@/lib/data";
import { C } from "@/lib/theme";
import { PreferencesForm } from "./filters";
import { PhotoEditor, ProfileForm, useMyProfile } from "./forms";
import { Mark } from "./mark";
import { Pass, PassPhoto, PersonDetails, SafetyActions } from "./person";
import { Alert, Btn, Dialog, Email, Empty, Failed, Field, H, Input, Link, Loading, Page, Panel, Password, Row, Skeleton, Switch, T, toast, useAction } from "./ui";

export function Likes() {
  const me = useMe(), qc = useQueryClient(), approved = me.data?.moderation === "approved", q = useLikes(approved), [open, setOpen] = useState<ProfileCard | null>(null);
  const act = (p: ProfileCard, action: "like" | "pass") => {
    setOpen(null); qc.setQueryData<ProfileCard[]>(["likes"], (l) => l?.filter((x) => x.id !== p.id));
    api("/swipes", { body: { profileId: p.id, action } }).then((r) => { keepQuota(qc, r.quota); if (r.matched) showMatch(r); void qc.invalidateQueries({ queryKey: ["chats"] }); }).catch((e) => { toast(e.message); void qc.invalidateQueries({ queryKey: ["likes"] }); void qc.invalidateQueries({ queryKey: ["quota"] }); });
  };
  const buttons = (p: ProfileCard, wide = false) => <Row gap={wide ? 12 : 6}><Btn tone="line" small={!wide} style={{ flex: 1, paddingHorizontal: 4 }} label={`Pass on ${p.displayName}`} onPress={() => act(p, "pass")}>Pass</Btn><Btn tone="pink" small={!wide} style={{ flex: wide ? 1 : 1.35, paddingHorizontal: 4 }} label={`Like ${p.displayName} back`} onPress={() => act(p, "like")}>Like back</Btn></Row>;
  return <Page title="Likes">{q.error ? <Failed error={q.error} retry={() => q.refetch()} /> : me.data && !approved ? <Empty title="Not just yet">People can like you once your profile is approved.</Empty> : !q.data ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>{[1, 2, 3, 4].map((i) => <Skeleton key={i} style={{ width: "47%", aspectRatio: .8 }} />)}</View>
    : !q.data.length ? <Empty title="No new likes" action={<Btn onPress={() => router.navigate("/discover")}>Go to Discover</Btn>}>When someone likes you, they'll appear here and you can like them back.</Empty>
    : <><T color={C.mute} style={{ marginTop: -10, marginBottom: 24 }}>These people already like you. Like one back and you match.</T><View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: "4%", rowGap: 32 }}>{q.data.map((p) => <Animated.View key={p.id} layout={LinearTransition} exiting={FadeOut} style={{ width: "48%" }}><Pressable accessibilityRole="button" accessibilityLabel={`See ${p.displayName}'s profile`} onPress={() => setOpen(p)}><Pass><View pointerEvents="none" style={{ aspectRatio: .8 }}><PassPhoto p={{ ...p, photos: p.photos.slice(0, 1) }} /></View><T w="d700" size={17} color={C.paper} style={{ paddingHorizontal: 16, paddingVertical: 11 }}>{p.displayName}, {p.age}</T></Pass></Pressable><View style={{ marginTop: 12 }}>{buttons(p)}</View></Animated.View>)}</View></>}
    <Dialog open={!!open} onClose={() => setOpen(null)} title={open ? `${open.displayName}, ${open.age}` : ""} footer={open && <View style={{ flex: 1 }}>{buttons(open, true)}</View>}>{open && <><Pass style={{ aspectRatio: .8, marginBottom: 24 }}><PassPhoto p={open} /></Pass><PersonDetails p={open} /><Row gap={24} style={{ marginTop: 24 }}><SafetyActions person={open} onGone={() => setOpen(null)} /></Row></>}</Dialog></Page>;
}

export function Profile() {
  const q = useMyProfile(), me = useMe(), [preview, setPreview] = useState(false);
  if (q.error && !q.data) return <Page><Failed error={q.error} retry={() => q.refetch()} /></Page>;
  if (!q.data) return <Page><Loading /></Page>;
  const p = q.data.preview;
  return <Page title="Your profile"><View style={{ gap: 16, borderRadius: 24, backgroundColor: C.ink, padding: 20, marginBottom: 24 }}><T color={C.paper}>{{ approved: "Your profile is live.", pending: "Your profile is being checked. You can keep editing.", rejected: `Change this, then save: ${me.data?.moderationNote ?? ""}`, incomplete: "Finish your profile to go live." }[me.data?.moderation ?? "pending"]}</T><Btn tone="pink" icon={<Eye size={20} color={C.ink} />} onPress={() => setPreview(true)} style={{ alignSelf: "flex-start" }}>See what others see</Btn></View>
    <Panel><PhotoEditor photos={q.data.photos} /></Panel><Panel><ProfileForm data={q.data} action="Save profile" onSaved={() => toast("Profile saved")} /></Panel>
    <Dialog open={preview} onClose={() => setPreview(false)} title={`${p.displayName}, ${p.age}`}><Pass style={{ aspectRatio: .8, marginBottom: 24 }}><PassPhoto p={p} /></Pass><PersonDetails p={p} /></Dialog></Page>;
}

function ChangeEmail({ current }: { current: string }) {
  const [f, setF] = useState({ email: "", password: "", code: "" }), [sent, setSent] = useState(false), { busy, error, run } = useAction(), qc = useQueryClient();
  const go = () => run(async () => { if (!sent) { await api("/account/email", { body: { email: f.email, password: f.password } }); setSent(true); } else { await api("/account/email", { method: "PATCH", body: { email: f.email, code: f.code } }); setSent(false); setF({ email: "", password: "", code: "" }); toast("Email changed"); void qc.invalidateQueries(); } });
  return <View style={{ gap: 20 }}><T color={C.mute}>You use {current}. Changing jobs? Move your account to your new work email.</T>{!sent ? <><Field label="New work email"><Email accessibilityLabel="New work email" value={f.email} onChangeText={(email) => setF({ ...f, email })} /></Field><Field label="Your password"><Password accessibilityLabel="Your password" value={f.password} onChangeText={(password) => setF({ ...f, password })} /></Field></> : <Field label={`Code sent to ${f.email}`}><Input code accessibilityLabel="6-digit code" value={f.code} onChangeText={(v) => setF({ ...f, code: v.replace(/\D/g, "") })} /></Field>}
    {error && <Alert>{error.message}</Alert>}<Btn tone="line" busy={busy} onPress={go} style={{ alignSelf: "flex-start" }}>{sent ? "Confirm new email" : "Send a code"}</Btn></View>;
}
function ChangePassword() {
  const [f, setF] = useState({ current: "", next: "" }), { busy, error, run } = useAction();
  return <View style={{ gap: 20 }}><Field label="Current password"><Password accessibilityLabel="Current password" value={f.current} onChangeText={(current) => setF({ ...f, current })} /></Field><Field label="New password" hint="At least 10 characters"><Password fresh accessibilityLabel="New password" value={f.next} onChangeText={(next) => setF({ ...f, next })} /></Field>
    {error && <Alert>{error.message}</Alert>}<Btn tone="line" busy={busy} style={{ alignSelf: "flex-start" }} onPress={() => run(async () => { await api("/account/password", { body: f }); setF({ current: "", next: "" }); toast("Password changed. Other devices are logged out."); })}>Change password</Btn></View>;
}
export const device = (ua: string) => { if (/OfficeCrush app/.test(ua)) return /iPhone/.test(ua) ? "App on iPhone" : "App on Android"; const b = /Edg/.test(ua) ? "Edge" : /Firefox/.test(ua) ? "Firefox" : /Chrome/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "Browser", o = /iPhone|iPad/.test(ua) ? "iPhone or iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : ""; return o ? `${b} on ${o}` : b; };
const Go = ({ children, onPress }: { children: string; onPress: () => void }) => <Pressable accessibilityRole="link" onPress={onPress} style={({ pressed }) => ({ minHeight: 48, flexDirection: "row", alignItems: "center", opacity: pressed ? .6 : 1 })}><T w={600} style={{ flex: 1 }}>{children}</T><ChevronRight size={20} color={C.mute} /></Pressable>;

export function Settings() {
  const me = useMe(), qc = useQueryClient(), prefs = useMyProfile(), billing = useBilling(), b = billing.data, sessions = useQuery<{ id: string; device: string; lastSeen: string; current: boolean }[]>({ queryKey: ["sessions"], queryFn: () => api("/account/sessions") });
  const [del, setDel] = useState(false), [password, setPassword] = useState(""), a = useAction(), d = useAction();
  if (!me.data) return <Page>{me.error ? <Failed error={me.error} retry={() => me.refetch()} /> : <Loading />}</Page>;
  return <Page title="Settings">
    <Panel title="Who you'd like to meet">{prefs.data ? <PreferencesForm full initial={prefs.data.preferences} action="Save preferences" onSaved={() => qc.resetQueries({ queryKey: ["discover"] })} /> : <Loading />}</Panel>
    <Panel title="Your plan"><Row style={{ justifyContent: "space-between", flexWrap: "wrap" }}><View><T w={600}>{b ? b.plans.find((p) => p.id === b.current.id)!.name : billing.error ? "Your plan didn't load" : "Loading"}</T>{b?.current.until && <T color={C.mute}>until {dayOf(b.current.until)}</T>}</View><Btn onPress={() => router.push("/plans")}>See plans</Btn></Row></Panel>
    <Panel title="Privacy"><Switch label="Hide my profile" hint="You won't be shown to new people. Your matches can still chat with you." checked={me.data.hidden} disabled={a.busy} onChange={(hidden) => a.run(async () => { await api("/profiles/me/visibility", { method: "PATCH", body: { hidden } }); await qc.invalidateQueries({ queryKey: ["me"] }); toast(hidden ? "Your profile is hidden" : "Your profile is visible"); })} /><View style={{ marginTop: 16, alignItems: "flex-start" }}><Link onPress={() => router.push("/blocked")}>People you've blocked</Link></View></Panel>
    <Panel title="Work email"><ChangeEmail current={me.data.email} /></Panel><Panel title="Password"><ChangePassword /></Panel>
    <Panel title="Where you're logged in"><View style={{ gap: 12 }}>{sessions.data?.map((s) => <Row key={s.id} style={{ justifyContent: "space-between" }}><T w={600} style={{ flexShrink: 1 }}>{device(s.device)}</T><T color={C.mute}>{s.current ? "This device" : whenOf(s.lastSeen)}</T></Row>)}</View>
      <Row style={{ flexWrap: "wrap", marginTop: 24 }}><Btn tone="line" busy={a.busy} onPress={() => a.run(async () => { await api("/auth/logout", { method: "POST" }); await leave(qc); })}>Log out</Btn>{(sessions.data?.length ?? 0) > 1 && <Btn tone="line" disabled={a.busy} onPress={() => a.run(async () => { await api("/account/sessions", { method: "DELETE" }); void sessions.refetch(); toast("Other devices are logged out"); })}>Log out other devices</Btn>}</Row>{a.error && <View style={{ marginTop: 16 }}><Alert>{a.error.message}</Alert></View>}</Panel>
    <Panel title="Help and rules"><Go onPress={() => openSite("/safety")}>Safety and getting help</Go><Go onPress={() => openSite("/how-it-works")}>How it works</Go><Go onPress={() => openSite("/privacy")}>Privacy</Go><Go onPress={() => openSite("/terms")}>Terms</Go></Panel>
    <Panel title="Delete account"><T color={C.mute} style={{ marginBottom: 20 }}>This removes your profile, photos, matches and messages straight away. It can't be undone.</T><Btn tone="line" style={{ alignSelf: "flex-start" }} onPress={() => setDel(true)}>Delete my account</Btn></Panel>
    <Dialog open={del} onClose={() => setDel(false)} title="Delete your account?" footer={<><Btn busy={d.busy} disabled={!password} style={{ flex: 1.5, paddingHorizontal: 8 }} onPress={() => d.run(async () => { await api("/account/delete", { body: { password } }); setDel(false); await leave(qc); })}>Delete my account</Btn><Btn tone="line" style={{ flex: 1, paddingHorizontal: 8 }} onPress={() => setDel(false)}>Keep it</Btn></>}><View style={{ gap: 20 }}><T>Everything goes now, and your matches lose their chat with you. If you only need a break, hide your profile instead.</T><Field label="Your password"><Password accessibilityLabel="Your password" value={password} onChangeText={setPassword} /></Field>{d.error && <Alert>{d.error.message}</Alert>}</View></Dialog></Page>;
}
export function Blocked() {
  const q = useQuery<{ id: string; displayName: string; at: string }[]>({ queryKey: ["blocked"], queryFn: () => api("/blocks") }), qc = useQueryClient();
  return <Page>{q.error ? <Failed error={q.error} retry={() => q.refetch()} /> : !q.data ? <Loading /> : !q.data.length ? <Empty title="You haven't blocked anyone">You can block someone from their profile or your chat.</Empty> : q.data.map((b) => <Row key={b.id} style={{ justifyContent: "space-between", borderBottomWidth: 2, borderColor: C.line, paddingVertical: 16 }}><T w={600}>{b.displayName}</T><Btn small tone="line" label={`Unblock ${b.displayName}`} onPress={() => { api(`/blocks/${b.id}`, { method: "DELETE" }).then(() => { void qc.invalidateQueries({ queryKey: ["blocked"] }); toast(`${b.displayName} is unblocked`); }).catch((e) => toast(e.message)); }}>Unblock</Btn></Row>)}</Page>;
}
export function Onboarding() {
  const q = useMyProfile(), me = useMe(), i = useSafeAreaInsets(), second = me.data?.onboarding === "preferences", qc = useQueryClient();
  return <Page key={String(second)} top={<Row style={{ justifyContent: "space-between", paddingTop: i.top + 16, marginBottom: 28 }}><Row gap={10}><Mark w={36} /><T w="d700" size={20}>OfficeCrush</T></Row><T w={600}>Step {second ? 2 : 1} of 2</T></Row>}><H w="d800" size={36}>{second ? "Who would you like to meet?" : "Make your pass"}</H><T size={18} color={C.mute} style={{ marginTop: 12, marginBottom: 32 }}>{second ? "You can change this whenever you like." : "This is what people see. Your email and birth date stay private."}</T>
    {q.error ? <Failed error={q.error} retry={() => q.refetch()} /> : !q.data || !me.data ? <Loading /> : second ? <Panel><PreferencesForm initial={q.data.preferences} action="Finish and see people" onSaved={() => router.replace("/discover")} /></Panel>
      : <><Panel><PhotoEditor photos={q.data.photos} /></Panel><Panel><ProfileForm data={q.data} action="Save and continue" onSaved={() => { if (!q.data.photos.length) toast("Add at least one photo to continue"); }} /></Panel>{!q.data.photos.length && <Row><Mark w={32} /><T w={500} style={{ flex: 1 }}>Add at least one photo to continue.</T></Row>}</>}
    <View style={{ alignItems: "center", marginTop: 28 }}><Link onPress={() => { api("/auth/logout", { method: "POST" }).catch(() => {}).then(() => leave(qc)); }}>Log out</Link></View></Page>;
}
