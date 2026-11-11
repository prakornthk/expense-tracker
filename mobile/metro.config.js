const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
// expo-sqlite web build imports .wasm (worker.ts) — web preview/design critique
config.resolver.assetExts.push("wasm");

module.exports = config;
