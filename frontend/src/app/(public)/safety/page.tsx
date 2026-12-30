import { Prose } from "@/components/site";
export const metadata = { title: "Safety" };
export default function Page() {
  return <Prose title="Stay in charge" intro="The controls you have, what the badge means, and what to do if something feels wrong.">
    <h2>What verified means</h2><p>A verified member could open a mailbox on a work email domain when they joined. That isn't an identity check, and no employer endorses anyone here. Take your time getting to know people.</p>
    <h2>Your controls</h2><ul><li>Block someone from their profile or your chat. You disappear from each other straight away.</li><li>Report someone and choose whether to attach your recent messages. Moderators can't open your chats.</li><li>Hide your profile whenever you want a break. Your matches stay.</li><li>Delete your account from Settings. It happens immediately.</li></ul>
    <h2>Meeting in person</h2><ul><li>Have a video call first.</li><li>Meet somewhere public and make your own way there and back.</li><li>Tell a friend where you're going.</li><li>Never send money, however good the story is.</li></ul>
    <h2 id="help">Get help</h2><p>If you're in danger, call your local emergency number first. Then report the person in the app so our moderators can act.</p></Prose>;
}
