"use client";
import { useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import { Component, useEffect, useRef, useState } from "react";
import { Mark } from "./mark";

export interface SceneProps { mode: "hero" | "heart"; on: "light" | "dark" | "pink" }
const Scene = dynamic(() => import("./scene"), { ssr: false });
class Fallback extends Component<{ children: React.ReactNode; to: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.to : this.props.children; }
}
/** Loads three.js only when the scene is near the screen, stops drawing when it isn't, and falls back to the flat mark without WebGL. */
export function HeartScene({ className = "", ...p }: SceneProps & { className?: string }) {
  const ref = useRef<HTMLDivElement>(null), still = !!useReducedMotion();
  const [seen, setSeen] = useState(false), [active, setActive] = useState(false), [webgl, setWebgl] = useState(true);
  useEffect(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) { setWebgl(false); return; }
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    const o = new IntersectionObserver(([e]) => { setActive(e.isIntersecting); if (e.isIntersecting) setSeen(true); }, { rootMargin: "120px" });
    o.observe(ref.current!); return () => o.disconnect();
  }, []);
  const flat = <div className="grid size-full place-items-center"><Mark className="w-2/5 max-w-72" /></div>;
  return <div ref={ref} className={className}>{!webgl ? flat : seen && <Fallback to={flat}><Scene {...p} active={active} still={still} /></Fallback>}</div>;
}
