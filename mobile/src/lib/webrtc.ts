import Constants, { ExecutionEnvironment } from "expo-constants";
import { createElement } from "react";
import type { StyleProp, ViewStyle } from "react-native";

/** Calls need parts that aren't inside the Expo Go test app. There, `rtc` is null and the call buttons explain why. */
const expoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
export const rtc: typeof import("react-native-webrtc") | null = expoGo ? null : require("react-native-webrtc");
/** Speaker or earpiece, ringing, and keeping the screen on during a call. */
export const audio: { start(o: object): void; stop(o?: object): void; startRingtone(...a: unknown[]): void; stopRingtone(): void; stopRingback(): void; setForceSpeakerphoneOn(on: boolean): void } | null = expoGo ? null : require("react-native-incall-manager").default;
export const VideoView = ({ stream, mirror, front, style }: { stream: any; mirror?: boolean; front?: boolean; style?: StyleProp<ViewStyle> }) => (rtc && stream ? createElement(rtc.RTCView, { streamURL: stream.toURL(), objectFit: "cover", mirror, zOrder: front ? 1 : 0, style }) : null);
