const manifestChunks = new WeakMap();
const maskedViewManifest = 'node_modules/@react-native-masked-view/masked-view/android/src/main/AndroidManifest.xml';

module.exports = {
  // Kotlin creates randomly named daemon session files while Gradle compiles
  // Expo's native plugins. They are build state, absent on an OTA worker.
  ignorePaths: ['**/.kotlin/**/*'],
  // masked-view's build.gradle removes this redundant attribute in place
  // because Android now takes it from `namespace`. OTA workers do not run
  // Gradle. Hash the same representation on both workers, retaining every
  // other manifest byte and the library's Gradle/Kotlin/Java sources.
  fileHookTransform(source, chunk, isEndOfFile) {
    if (source.type !== 'file' || source.filePath.replace(/\\/g, '/') !== maskedViewManifest) return chunk;
    const chunks = manifestChunks.get(source) ?? [];
    if (chunk !== null) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    if (!isEndOfFile) {
      manifestChunks.set(source, chunks);
      return null;
    }
    manifestChunks.delete(source);
    return Buffer.concat(chunks).toString('utf8').replaceAll('package="org.reactnative.maskedview"', '');
  },
  sourceSkips: [
    'ExpoConfigVersions',
    'PackageJsonAndroidAndIosScriptsIfNotContainRun',
  ],
};
