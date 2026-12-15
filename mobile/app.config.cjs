module.exports = ({ config }) => {
  // EAS builds have no Metro host to discover. Reject a build that would try
  // to contact localhost on the phone instead of the TrackFleet services.
  if (process.env.EAS_BUILD === 'true') {
    for (const name of ['EXPO_PUBLIC_SIM_URL', 'EXPO_PUBLIC_WEB_URL']) {
      let url;
      try {
        url = new URL(process.env[name]);
      } catch {
        throw new Error(`Configura ${name} con la URL accesible desde el teléfono antes de compilar en EAS.`);
      }
      if (
        !['http:', 'https:'].includes(url.protocol) ||
        ['localhost', '127.0.0.1', '[::1]', '0.0.0.0'].includes(url.hostname) ||
        url.username || url.password
      ) {
        throw new Error(`${name} debe ser una URL HTTP(S) accesible desde el teléfono, sin credenciales ni localhost.`);
      }
    }
  }
  return config;
};
