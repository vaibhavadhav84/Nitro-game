# Apex Tide

A landscape arcade racer for Android and iOS. Open this directory in Android Studio or VS Code and run **lib/main.dart**. The Flutter app contains the entire game and works offline. It needs a device with a WebGL 2 capable system WebView. Unity, a server and Node.js are unnecessary for normal builds.

```sh
flutter pub get
flutter devices
flutter run
```

Select a connected Android phone, emulator or iOS Simulator in the IDE. With multiple devices, use `flutter run -d <device-id>`.

**First lap**  Open Garage, choose Strada V12 or Rook GT, select a paint and confirm the car. Choose Race, Classic Race, Neon Quay and Start Race. Acceleration is automatic. Steer with the left thumb. Hold Drift while turning and tap Nitro twice, timing the second tap to the prompt. Keep straight at the first ramp for a jump.

- [Run, build and sign](docs/setup.md)
- [Controls and progression](docs/gameplay.md)
- [Flutter source, graphics and simulation](docs/architecture.md)
- [Original work and licenses](docs/asset-licenses.md)

Flutter and Riverpod own the menus, settings, progression and save state. The embedded 3D renderer, race controls, audio and vehicle simulation use local JavaScript and Three.js. Editable source is in `engine/src/`. The generated `assets/game/apex.html` ships with the project. Run `npm ci` and `npm run build` inside `engine/` after editing that source. Rebuild the Flutter app to pick up changed assets.
