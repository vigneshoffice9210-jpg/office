import { ChatList, ChatRoom } from "@/components/chat";
export const metadata = { title: "Chat" };
export default async function Page({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  return <div className="flex md:gap-3 md:p-3"><aside aria-label="Your chats" className="hidden h-[calc(100dvh-1.500rem)] w-84 shrink-0 overflow-y-auto p-4 lg:block"><h1 className="mb-4 px-2 pt-3 text-3xl font-extrabold">Chats</h1><ChatList current={matchId} /></aside><ChatRoom key={matchId} id={matchId} /></div>;
}
