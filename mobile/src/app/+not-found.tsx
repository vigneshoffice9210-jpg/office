import { router } from "expo-router";
import { View } from "react-native";
import { Btn, Empty } from "@/components/ui";
export default function Page() { return <View style={{ flex: 1, justifyContent: "center" }}><Empty title="This page isn't here" action={<Btn onPress={() => router.replace("/")}>Go to the start</Btn>}>The link may be old or mistyped.</Empty></View>; }
