import { createElement } from "react";
import { StyleSheet, type StyleProp, type ViewStyle } from "react-native";
/** Used only when the app is previewed in a browser. */
export const rtc: any = { mediaDevices: navigator.mediaDevices, RTCPeerConnection, MediaStream };
export const audio = null;
export const VideoView = ({ stream, mirror, front, style }: { stream: any; mirror?: boolean; front?: boolean; style?: StyleProp<ViewStyle> }) => createElement("video", { ref: (el: HTMLVideoElement | null) => { if (el && el.srcObject !== stream) el.srcObject = stream; }, autoPlay: true, playsInline: true, muted: !!front, style: { ...StyleSheet.flatten(style), objectFit: "cover", transform: mirror ? "scaleX(-1)" : undefined } });
