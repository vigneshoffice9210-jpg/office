import { Prose } from "@/components/site";
export const metadata = { title: "About" };
export default function Page() {
  return <Prose title="Work is where the day goes." intro="OfficeCrush is for people who'd like to meet someone new without turning to the desk next to theirs.">
    <p>We ask for a work email because it adds a little friction for fake accounts and a little common ground for everyone else. Then we get out of the way: your company never learns that you're here.</p>
    <h2>What we won't do</h2><ul><li>Rank anyone by employer, salary or seniority.</li><li>Give companies or HR teams any access.</li><li>Charge for safety. Blocking, reporting and deleting your account are free.</li><li>Claim a verified email proves more than it does.</li></ul></Prose>;
}
