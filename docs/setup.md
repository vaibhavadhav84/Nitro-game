# Run and deploy

Use the Flutter project root containing `pubspec.yaml`. The checked build environment used Flutter 3.50.3 stable, Dart 3.14.3, JDK 25 for Gradle, Java 17 bytecode, the Android SDK, Xcode 27 and Apple Silicon. Flutter generates the Swift Package Manager integration for the iOS plugins. Use a current WebGL 2 capable Android System WebView or WKWebView.

## Development

```sh
flutter doctor -v
flutter pub get
flutter analyze
flutter test
flutter devices
flutter run
```

On this Mac the Android virtual device is named Pixel_6a. Use `flutter emulators --launch Pixel_6a` and then `flutter run -d emulator-5554` if that is its listed ID. For iOS, start Simulator and use its ID with `flutter run -d`. Android and iOS are the targets. Running the HTML file alone provides a small engine test menu and omits the Flutter garage, career and saves.

If a device reports a graphics error, check its system WebView, hardware acceleration and WebGL 2 support. Try a physical device. Select Settings → Low graphics to reduce GPU load after launch. The FPS options are targets.

## Android

```sh
flutter build apk --release
flutter build appbundle --release
```

The installable file is `build/app/outputs/flutter-apk/app-release.apk`. The bundle is `build/app/outputs/bundle/release/app-release.aab`. To update a locally installed copy with the same signer, use `adb install -r build/app/outputs/flutter-apk/app-release.apk`.

For local testing, these builds default to the Android SDK debug signer. Configure an upload key before Play distribution. Supply an untracked `android/key.properties` containing `storeFile`, `storePassword`, `keyAlias` and `keyPassword`. Use an absolute keystore path or one relative to `android/`. Rebuild after configuring it. Keep signing files and credentials out of the source archive. The application ID is `studio.nightshift.velocity`. Confirm your organization's ID, versions and ownership before a public release.

## iOS

```sh
flutter build ios --simulator --debug
flutter build ios --release --no-codesign
```

The simulator app is in `build/ios/iphonesimulator/Runner.app`. The unsigned device build is in `build/ios/iphoneos/Runner.app`. A physical iPhone or TestFlight distribution requires Apple signing. Open `ios/Runner.xcworkspace`, set the Runner bundle identifier and development team, configure signing, then use `flutter build ipa --release` with the appropriate export settings. No signing credentials are included.

## Engine development

Only use Node when changing or testing gameplay source. The local test setup used Node 24 and Chrome. After changing engine source rebuild the bundle, then rebuild or relaunch the Flutter app.

```sh
cd engine
npm ci
npm test
npm run build
FULL=1 npm run smoke
```

The full smoke test launches a temporary Chrome profile with simulated touch input. It checks the bridge, a complete race, simultaneous drift and steering, pause, camera switching, all three track renders and exit. Screenshots go to `engine/artifacts/`. Use `npm run smoke` for a shorter check.

## Release checks still needed

Profile sustained frame time, memory, battery and thermal behavior on physical Android and iOS devices. Check tilt in both landscape orientations, speaker output, gestures near cutouts, interruptions and low-memory recovery. Validate signed upgrades and store metadata before submission. There is no dependency on Unity Editor or a native Unity export.

## Android build JVM

The release lint parser used by this project called [List.removeLast](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/List.html#removeLast()) and crashed on the Java 17 runtime. The project uses [Gradle daemon JVM criteria](https://docs.gradle.org/current/userguide/gradle_daemon.html) to select JDK 25, which is installed on the development Mac. Keep JDK 25 visible to Gradle when rebuilding elsewhere. The app still targets Java 17 bytecode.

## Verified local runs

- The Pixel 6a Android emulator ran the Flutter app, live garage and Classic Race. The game recorded the finish, awarded credits, saved locally and restarted. A release APK installed over the development build and retained progress.
- On the iPhone 17 simulator the first graphics attempts stalled or lost the WebGL context. After reducing iOS antialiasing and graphics load and adding late startup recovery, the app displayed the live showroom. A full race has not been verified on iOS.
- Browser tests exercised the packaged game on all three tracks, including simultaneous steering and drift. These are functional checks, not performance benchmarks.
- The Android APK and App Bundle use a local debug signing key. The iOS device app is unsigned. No store publication was attempted.
