import Link from "next/link";
import { Prose } from "@/components/site";
export const metadata = { title: "How it works" };
const STEPS = [["Confirm your work email", "Enter your company email address and we send a 6-digit code to that mailbox. We don't ask for your company's name or website."],
  ["Make your pass", "Add your name, photos, interests and who you'd like to meet. A person checks new profiles before anyone else sees them."],
  ["Like or pass", "You see one person at a time, from outside your office. Swipe, press the buttons, or use the arrow keys."],
  ["Match, then talk", "When you both like each other, a private chat opens with voice and video calls. You can unmatch, block or report at any point."]];
export default function Page() {
  return <Prose title="How it works" intro="Four steps, about five minutes, and one work email."><ol className="grid gap-10">{STEPS.map(([t, d], i) => (
    <li key={t} className="!ml-0 grid !list-none grid-cols-[auto_1fr] gap-6"><span aria-hidden className="grid size-14 place-items-center rounded-full bg-pink font-display text-2xl font-bold">{i + 1}</span><div><h2 className="!mt-2">{t}</h2><p className="mt-2 text-lg text-mute">{d}</p></div></li>))}</ol>
    <Link href="/register" className="btn btn-black mt-8 justify-self-start">Join with work email</Link></Prose>;
}
