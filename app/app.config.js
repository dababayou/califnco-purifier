const { existsSync } = require('node:fs');
const { resolve } = require('node:path');

module.exports = ({ config }) => {
  const { googleServicesFile, ...android } = config.android;
  if (googleServicesFile && existsSync(resolve(__dirname, googleServicesFile))) {
    android.googleServicesFile = googleServicesFile;
  }
  return { ...config, android };
};
