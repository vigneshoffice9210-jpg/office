import { z } from "zod";
import { userRoute } from "@/lib/http";
import { checkout } from "@/lib/billing";
/** The price comes from the database. The browser only names the plan. */
export const POST = userRoute(async ({ user, body }) => checkout(user.id, (await body(z.object({ plan: z.enum(["basic", "medium", "pro"]) }))).plan), { name: "checkout", max: 15, seconds: 3600 });
