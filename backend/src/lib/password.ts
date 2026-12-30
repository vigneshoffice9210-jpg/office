import argon2 from "argon2";
const opts = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;
export const hashPassword = (p: string) => argon2.hash(p, opts);
let dummy: Promise<string> | null = null;
/** Runs a full verify even when there is no account, so response time does not reveal which emails exist. */
export async function verifyPassword(hash: string | null | undefined, password: string) {
  const h = hash ?? (await (dummy ??= hashPassword("no-such-account")));
  const ok = await argon2.verify(h, password).catch(() => false);
  return !!hash && ok;
}
