const required = (name: string) => {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set. Run "npm run setup" or copy backend/.env.example to backend/.env.`);
  return v;
};
const list = (v?: string) => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);

export const env = {
  get isProd() { return process.env.NODE_ENV === "production"; },
  get appUrl() { return (process.env.APP_URL || `http://localhost:${process.env.PORT || 3100}`).replace(/\/$/, ""); },
  get secureCookies() { return this.appUrl.startsWith("https://"); },
  get databaseUrl() { return required("DATABASE_URL"); },
  get encryptionKeys() { return required("ENCRYPTION_KEYS"); },
  get blindIndexKey() { return required("BLIND_INDEX_KEY"); },
  get storageDir() { return process.env.STORAGE_DIR || "./storage"; },
  get stunUrls() { return list(process.env.STUN_URLS); },
  get turnUrls() { return list(process.env.TURN_URLS); },
  get turnSecret() { return process.env.TURN_SECRET || ""; },
  /** Test payments and printed emails exist only here, so neither can happen on a real site. */
  get onLocalhost() { return /^http:\/\/localhost(:|$)/.test(this.appUrl); },
  /** Overridden by the automated tests only. */
  get razorpayUrl() { return process.env.RAZORPAY_API_URL || "https://api.razorpay.com"; },
  get turnRelayOnly() { return process.env.TURN_RELAY_ONLY === "true"; },
};
