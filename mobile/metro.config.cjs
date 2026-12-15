const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Share only the platform-independent mock data with the existing web app.
config.watchFolders = [path.resolve(__dirname, '../src/data')];
module.exports = config;
