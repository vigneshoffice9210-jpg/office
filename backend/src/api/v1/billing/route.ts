import { userRoute } from "@/lib/http";
import { billing } from "@/lib/billing";
export const GET = userRoute(({ user }) => billing(user.id), { name: "billing", max: 120, seconds: 600 });
