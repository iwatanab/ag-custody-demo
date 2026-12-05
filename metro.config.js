// Metro configuration. The archived app under `archive/` is not part of this
// build, so Metro neither watches nor resolves anything inside it.
const path = require('node:path')
const {getDefaultConfig} = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
const archive = path.join(__dirname, 'archive')
const escaped = archive.replace(/[/\\^$.*+?()[\]{}|]/g, '\\$&')
config.resolver.blockList = [new RegExp(`${escaped}[/\\\\].*`)]

module.exports = config
