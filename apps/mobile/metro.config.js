const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Metro only reads the workspaces by default, and the tokens and shapes live in design/.
config.watchFolders.push(path.resolve(__dirname, '../../design'));

module.exports = config;
