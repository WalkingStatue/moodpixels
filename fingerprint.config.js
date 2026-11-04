module.exports = {
  // Kotlin creates randomly named daemon session files while Gradle compiles
  // Expo's native plugins. They are build state, absent on an OTA worker.
  ignorePaths: ['**/.kotlin/**/*'],
  sourceSkips: [
    'ExpoConfigVersions',
    'PackageJsonAndroidAndIosScriptsIfNotContainRun',
  ],
};
