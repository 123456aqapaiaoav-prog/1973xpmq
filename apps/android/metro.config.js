const path = require('node:path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
// Metro's package-exports lookup probes `./crypto.js`, which @noble/hashes
// does not export; pin the browser-safe root file to avoid the fallback warning.
const cryptoPackageRoot = path.resolve(__dirname, '../../packages/crypto')
const nobleEntry = require.resolve('@noble/hashes', { paths: [cryptoPackageRoot] })
const nobleCrypto = path.join(path.dirname(nobleEntry), 'crypto.js')
const upstreamResolveRequest = config.resolver.resolveRequest

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === '@noble/hashes/crypto' || moduleName === '@noble/hashes/crypto.js') {
    return { type: 'sourceFile', filePath: nobleCrypto }
  }
  if (typeof upstreamResolveRequest === 'function') {
    return upstreamResolveRequest(context, moduleName, platform)
  }
  return context.resolveRequest(context, moduleName, platform)
}

module.exports = config
