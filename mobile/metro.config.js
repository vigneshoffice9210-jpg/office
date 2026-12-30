const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

// Rules, options and types come straight from the backend, so the app and the website can't drift apart.
const shared = path.resolve(__dirname, "../backend/src/shared");
const config = getDefaultConfig(__dirname);
config.watchFolders = [...(config.watchFolders ?? []), shared];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, "node_modules")];
const resolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (ctx, name, platform) => {
  const to = name.startsWith("@shared/") ? path.join(shared, name.slice(8)) : name;
  return (resolve ?? ctx.resolveRequest)(ctx, to, platform);
};
module.exports = config;
