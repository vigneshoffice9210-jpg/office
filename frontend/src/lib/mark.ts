/** The OfficeCrush mark: two capsules, one per person, leaning together into a heart. Each half is clipped at the centre seam.
 *  There is one version. The white edge keeps it readable on black and pink, so it is never recoloured. */
export const MARK = {
  w: 88, h: 74, left: "M22.500 22.500 44 51.500", right: "M65.500 22.500 44 51.500", stroke: 42, edge: 53,
  shineL: "M15 19.500C17 14.500 21 12 25.500 12", shineR: "M58 19.500C60 14.500 64 12 68.500 12",
  pink: ["#ff6cab", "#ff1f7d"], black: ["#4a3a43", "#000"],
} as const;
const half = (clip: string, d: string, fill: string, shine: string) =>
  `<g clip-path="url(#${clip})"><path d="${d}" stroke="#fff" stroke-width="${MARK.edge}"/><path d="${d}" stroke="url(#${fill})" stroke-width="${MARK.stroke}"/></g><path d="${shine}" stroke="#fff" stroke-opacity=".75" stroke-width="4.500"/>`;
/** The same drawing as the Mark component, for logo files and app icons. */
export const markSvg = () =>
  `<defs><clipPath id="l"><path d="M-9-9H44V90H-9z"/></clipPath><clipPath id="r"><path d="M44-9H99V90H44z"/></clipPath><linearGradient id="a" gradientUnits="userSpaceOnUse" x1="10" y1="0" x2="50" y2="74"><stop stop-color="${MARK.pink[0]}"/><stop offset="1" stop-color="${MARK.pink[1]}"/></linearGradient><linearGradient id="b" gradientUnits="userSpaceOnUse" x1="78" y1="0" x2="40" y2="74"><stop stop-color="${MARK.black[0]}"/><stop offset="1" stop-color="${MARK.black[1]}"/></linearGradient></defs><g fill="none" stroke-linecap="round">${half("l", MARK.left, "a", MARK.shineL)}${half("r", MARK.right, "b", MARK.shineR)}</g>`;
