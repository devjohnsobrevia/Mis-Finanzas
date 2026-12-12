const appJson = require('./app.json');

const rawBaseUrl = (process.env.EXPO_BASE_URL || '').trim().replace(/\/+$/, '');

module.exports = () => {
  const baseExpo = appJson.expo || {};
  return {
    ...baseExpo,
    experiments: {
      ...(baseExpo.experiments || {}),
      ...(rawBaseUrl ? { baseUrl: rawBaseUrl } : {}),
    },
  };
};
