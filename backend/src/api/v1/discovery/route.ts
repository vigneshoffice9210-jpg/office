import { userRoute } from "@/lib/http";
import { isId } from "@/lib/crypto";
import { discover } from "@/lib/matching";
export const GET = userRoute(({ req, user }) => {
  const c = req.address.searchParams.get("cursor");
  return discover(user.id, c === "w" || isId(c?.replace(/^w/, "")) ? c : null);
}, { name: "discovery", max: 120, seconds: 600 });
