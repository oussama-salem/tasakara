const { getDefaultConfig } = require("expo/metro-config");
const config = getDefaultConfig(__dirname);
config.resolver.blockList = [/[\\/]\.expo[\\/]firebase[\\/].*/];
if (process.env.TASAKARA_EMULATORS === "1") {
  config.resolver.resolveRequest = (ctx, name, platform) =>
    ctx.resolveRequest(
      ctx,
      name.endsWith("/config/firebase") ? name + ".qa" : name,
      platform,
    );
}
module.exports = config;
