// AsyncStorage's native module is absent under jest; the package ships an
// in-memory stand-in for exactly this.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
