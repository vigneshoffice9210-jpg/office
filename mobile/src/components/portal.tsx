import { createContext, useCallback, useContext, useEffect, useId, useMemo, useState } from "react";
import { BackHandler, StyleSheet, View } from "react-native";

type Item = { el: React.ReactNode; level: number };
const Ctx = createContext<{ put: (id: string, item: Item | null) => void }>({ put: () => {} });

/**
 * Dialogs, menus, calls and messages are drawn here, above every screen. The phone's own pop-up windows can't be opened
 * from one another reliably on iPhone, and this app often goes from one dialog to the next.
 */
export function PortalHost({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ReadonlyMap<string, Item>>(new Map());
  const put = useCallback((id: string, item: Item | null) => setItems((m) => { const n = new Map(m); if (item) n.set(id, item); else n.delete(id); return n; }), []);
  const value = useMemo(() => ({ put }), [put]);
  const covered = [...items.values()].some((i) => i.level < 5);
  return <Ctx.Provider value={value}>
    <View style={{ flex: 1 }} aria-hidden={covered} importantForAccessibility={covered ? "no-hide-descendants" : "auto"} accessibilityElementsHidden={covered}>{children}</View>
    {[...items].sort((a, b) => a[1].level - b[1].level).map(([id, i]) => <View key={id} style={StyleSheet.absoluteFill} pointerEvents="box-none" accessibilityViewIsModal={i.level < 5}>{i.el}</View>)}</Ctx.Provider>;
}
/** Levels: 1 dialogs, 2 full-screen views, 3 matches, 4 calls, 5 short messages. `onBack` answers Android's back button. */
export function Portal({ children, level = 1, onBack }: { children: React.ReactNode; level?: number; onBack?: () => void }) {
  const id = useId(), { put } = useContext(Ctx);
  useEffect(() => { put(id, { el: children, level }); }); // on every render, so the content stays current
  useEffect(() => () => put(id, null), [id, put]);
  useEffect(() => { if (!onBack) return; const s = BackHandler.addEventListener("hardwareBackPress", () => { onBack(); return true; }); return () => s.remove(); }, [onBack]);
  return null;
}
