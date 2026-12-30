import { View } from "react-native";
import { Blocked } from "@/components/pages";
import { TopBar } from "@/components/shell";
export default function Screen() { return <View style={{ flex: 1 }}><TopBar back="Blocked" /><Blocked /></View>; }
