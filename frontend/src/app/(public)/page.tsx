import { Hero } from "@/components/hero";
import { CallScene, JoinScene, MatchScene, PassRing } from "@/components/landing";

const FAQ = [
  ["Can my employer see that I've joined?", "No. Employers have no account, dashboard or report. We use your email's domain only to check that you can open a work mailbox."],
  ["Which emails are accepted?", "Any address on a company domain, like you@company.com. Gmail, Outlook, Yahoo and other personal or temporary addresses aren't accepted."],
  ["What does the verified badge prove?", "That the person could open a mailbox on a work email domain when they joined. It doesn't prove who they are, what their job is, or that they still work there."],
  ["Will people see where I work?", "No. We never ask for your company's name, and other members never see your email address or its domain."],
  ["What does it cost?", "Joining is free. On Free you can like or pass on a set number of people, then you wait a few hours for more. Basic, Medium and Pro raise or remove that limit for the days you pay for, and nothing renews by itself. Chat and calls with your matches aren't limited on any plan. Blocking, reporting, hiding your profile and deleting your account will always be free."],
] as const;
export default function Home() {
  return (
    <main><Hero /><PassRing /><MatchScene /><CallScene />
      <section className="bg-paper"><div className="mx-auto grid max-w-7xl gap-10 px-5 py-24 sm:px-8 lg:grid-cols-[1fr_1.6fr]"><h2 className="text-4xl font-extrabold sm:text-5xl">Before you join</h2>
        <div>{FAQ.map(([q, a]) => <details key={q} className="group border-b-2 border-ink py-5"><summary className="flex list-none items-center justify-between gap-6 font-display text-xl font-bold [&::-webkit-details-marker]:hidden">{q}<span aria-hidden className="text-3xl leading-none transition-transform group-open:rotate-45">+</span></summary><p className="mt-3 max-w-2xl text-mute">{a}</p></details>)}</div></div></section>
      <JoinScene />
    </main>
  );
}
