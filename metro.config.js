// Learn more https://docs.expo.io/guides/customizing-metro
const fs = require('node:fs');
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// `@client/<file>` resolves to clients/<CLIENT>/assets/<file>, so each build
// bundles only its own client's images (e.g. `require('@client/logo.png')`).
// The client id is checked the same way as in app.config.ts.
const clientId = process.env.CLIENT || 'demo';
if (!/^[a-z0-9-]+$/.test(clientId)) {
  throw new Error(`Invalid CLIENT "${clientId}".`);
}
const clientAssets = path.join(__dirname, 'clients', clientId, 'assets');
if (!fs.existsSync(clientAssets)) {
  throw new Error(`No assets folder for CLIENT "${clientId}".`);
}

const defaultResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolve = defaultResolve ?? context.resolveRequest;
  if (moduleName.startsWith('@client/')) {
    const file = path.join(clientAssets, moduleName.slice('@client/'.length));
    return resolve(context, file, platform);
  }
  return resolve(context, moduleName, platform);
};

module.exports = withNativeWind(config, { input: './global.css' });
