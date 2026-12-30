const { withAndroidManifest } = require("expo/config-plugins");

/** Android refuses plain http in installed apps. It is allowed only for test builds that point at a computer on your Wi-Fi. */
module.exports = ({ config }) => {
  if (!/^http:\/\//.test(process.env.EXPO_PUBLIC_API_URL ?? "")) return config;
  return withAndroidManifest(config, (c) => {
    c.modResults.manifest.application[0].$["android:usesCleartextTraffic"] = "true";
    return c;
  });
};
