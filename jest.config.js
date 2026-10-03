module.exports = {
  preset: "jest-expo",
  // The separate public website uses Playwright, not the mobile Jest preset.
  roots: ['<rootDir>/__tests__', '<rootDir>/__mocks__'],
  // Reanimated 4 pulls in react-native-worklets, whose `*.native.ts` entry
  // requires a native module that does not exist under jest — importing it
  // throws before any test runs. This resolver (shipped by the package for
  // exactly this) drops the `.native` extension inside react-native-worklets so
  // its plain TS implementation is used instead. Needed by any test that
  // touches PressableScale, i.e. most component tests.
  resolver: 'react-native-worklets/jest/resolver.js',
  setupFiles: ['<rootDir>/jest.setup.js'],
  setupFilesAfterEnv: [],
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|@noble/hashes/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg)"
  ],
  moduleNameMapper: {
    '^react-native/setup-env$': '<rootDir>/node_modules/react-native/jest/setup.js'
  }
};
