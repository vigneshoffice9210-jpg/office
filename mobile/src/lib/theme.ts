/** The website's colours and type (frontend/src/app/globals.css). */
export const C = {
  pink: "#ff2e88", pinkTop: "#ff6fae", pinkMid: "#ffc2dc", pinkSoft: "#fff0f6", pinkDeep: "#c2004e",
  ink: "#000", paper: "#fff", mute: "#5c5560", line: "#efe3e9", app: "#fbf3f7", theirs: "#f1e8ed", off: "#a3979d",
} as const;
export const F = { 400: "Inter_400Regular", 500: "Inter_500Medium", 600: "Inter_600SemiBold", 700: "Inter_700Bold", d700: "Poppins_700Bold", d800: "Poppins_800ExtraBold" } as const;
export const SHADOW = { shadowColor: "#780a41", shadowOpacity: .16, shadowRadius: 22, shadowOffset: { width: 0, height: 14 }, elevation: 5 } as const;
/** Screens stay a comfortable width on tablets. */
export const WIDE = { width: "100%", maxWidth: 560, alignSelf: "center" } as const;
