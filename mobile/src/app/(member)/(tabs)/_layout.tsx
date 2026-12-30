import { Tabs } from "expo-router/js-tabs";
import { TabBar, TopBar } from "@/components/shell";
import { C } from "@/lib/theme";
export const unstable_settings = { initialRouteName: "discover" };
export default function TabsLayout() {
  return <Tabs backBehavior="initialRoute" tabBar={(p) => <TabBar {...p} />} screenOptions={{ header: () => <TopBar />, sceneStyle: { backgroundColor: C.app } }}>{["discover", "likes", "chats", "profile", "settings"].map((name) => <Tabs.Screen key={name} name={name} />)}</Tabs>;
}
