import { userRoute } from "@/lib/http";
import { gifSearchOn, searchGifs } from "@/lib/gifs";
export const GET = userRoute(async ({ req }) => ({ search: gifSearchOn(), items: gifSearchOn() ? await searchGifs((req.address.searchParams.get("q") ?? "").trim().slice(0, 50)) : [] }), { name: "gifs", max: 60, seconds: 60 });
