module.exports = {
  preset: "jest-expo",
  // The separate public website uses Playwright, not the mobile Jest preset.
  roots: ['<rootDir>/__tests__', '<rootDir>/__mocks__'],
  setupFiles: ['<rootDir>/jest.setup.js'],
  setupFilesAfterEnv: [],
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|@noble/hashes/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg)"
  ]
};
