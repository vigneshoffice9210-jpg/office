import Link from "next/link";
import { Mark } from "@/components/mark";
export default function NotFound() { return <main className="on-pink grid min-h-dvh place-content-center justify-items-center gap-6 bg-pink p-6 text-center"><Mark className="w-36" /><h1 className="text-5xl font-extrabold">This page isn't here</h1><p>The link may be old or mistyped.</p><Link href="/" className="btn btn-black">Go to the home page</Link></main>; }
