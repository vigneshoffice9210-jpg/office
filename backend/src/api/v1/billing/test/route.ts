import { z } from "zod";
import { userRoute } from "@/lib/http";
import { payTest } from "@/lib/billing";
export const POST = userRoute(async ({ user, body }) => payTest(user.id, (await body(z.object({ paymentId: z.uuid() }))).paymentId));
