// Sentry's version of Expo's default config: it gives each bundle an ID, so crash reports
// can be matched to the original code. Replay and feedback are left out of the web bundle.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname, {
  includeWebReplay: false,
  includeWebFeedback: false,
});
