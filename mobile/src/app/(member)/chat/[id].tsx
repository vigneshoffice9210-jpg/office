import { useLocalSearchParams } from "expo-router";
import { ChatRoom } from "@/components/chat";
export default function Chat() { const { id } = useLocalSearchParams<{ id: string }>(); return <ChatRoom key={id} id={id} />; }
