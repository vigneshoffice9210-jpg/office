import { View } from "react-native";
import { Plans } from "@/components/plans";
import { TopBar } from "@/components/shell";
export default function Screen() { return <View style={{ flex: 1 }}><TopBar back="Plans" /><Plans /></View>; }
