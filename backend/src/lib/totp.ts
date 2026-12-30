import * as OTPAuth from "otpauth";
export const totp = (secret: string, label = "admin") => new OTPAuth.TOTP({ issuer: "OfficeCrush Admin", label, secret: OTPAuth.Secret.fromBase32(secret) });
/** Returns the matched 30-second step, so a used code can be refused a second time. */
export function totpStep(secret: string, code: string): number | null {
  const delta = totp(secret).validate({ token: code, window: 1 });
  return delta === null ? null : Math.floor(Date.now() / 30_000) + delta;
}
