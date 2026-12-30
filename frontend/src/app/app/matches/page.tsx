import { ChatList } from "@/components/chat";
export const metadata = { title: "Chats" };
export default function Page() { return <div className="mx-auto max-w-3xl px-3 pb-10 md:px-8 md:py-10"><h1 className="mb-6 px-1 text-3xl font-extrabold md:text-4xl">Chats</h1><ChatList /></div>; }
