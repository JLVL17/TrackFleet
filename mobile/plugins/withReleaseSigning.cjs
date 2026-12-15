const { withAppBuildGradle } = require('expo/config-plugins');

// Keep local releases unsigned unless an upload key is configured. EAS supplies
// its own signing configuration. Apply on every prebuild, including clean ones.
module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (config) => {
    const gradle = config.modResults;
    if (gradle.language !== 'groovy') throw new Error('TrackFleet requiere app/build.gradle en Groovy');
    if (gradle.contents.includes('// TrackFleet release signing')) return config;
    const debugRelease = /(release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/;
    if (!debugRelease.test(gradle.contents))
      throw new Error('No se encontró la firma release de la plantilla Android; revisa su configuración');
    gradle.contents = gradle.contents.replace(debugRelease, '$1// Signing is configured below for EAS or a local upload key.');
    gradle.contents += `
// TrackFleet release signing
if (project.hasProperty('TRACKFLEET_UPLOAD_STORE_FILE')) {
    android.signingConfigs.create('release') {
        storeFile file(project.property('TRACKFLEET_UPLOAD_STORE_FILE'))
        storePassword project.property('TRACKFLEET_UPLOAD_STORE_PASSWORD')
        keyAlias project.property('TRACKFLEET_UPLOAD_KEY_ALIAS')
        keyPassword project.property('TRACKFLEET_UPLOAD_KEY_PASSWORD')
    }
    android.buildTypes.release.signingConfig = android.signingConfigs.release
}
`;
    return config;
  });
};
