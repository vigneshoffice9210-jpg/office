"use client";
import { Mark } from "@/components/mark";
export default function ErrorPage({ reset }: { reset: () => void }) { return <main className="grid min-h-dvh place-content-center justify-items-center gap-6 p-6 text-center"><Mark className="w-44" /><h1 className="text-5xl font-extrabold">This page stopped working</h1><p>Try loading it again. Your data is safe.</p><button onClick={reset} className="btn btn-black">Try again</button></main>; }
