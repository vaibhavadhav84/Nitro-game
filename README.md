# Nitro Crest: Car Racing 3D

Nitro Crest is an offline arcade racer for Android and iOS. In **Classic Race**, you have one lap to beat five rivals. Drift through corners and launch off ramps to charge your nitro. Tap **Nitro** to boost, then tap again when the prompt appears for **Perfect Nitro**.

![A red car chasing two rivals through Neon Quay at 291 km/h with Perfect Nitro active](docs/screenshots/neon-quay.png)

## Race the three circuits

Learn each route in **Practice**, then try to beat the **Time Trial** targets of 37 seconds on Neon Quay, 41 on Redline Pass and 45 on Solstice Bay. In **Knockdown**, use your boost to take out rivals before the finish line.

| Redline Pass | Solstice Bay |
| :---: | :---: |
| ![Time trial through the red rock canyons of Redline Pass](docs/screenshots/redline-pass.png) | ![Time trial across the suspension bridge at sunset on Solstice Bay](docs/screenshots/solstice-bay.png) |

Start with the **Strada V12** or **Rook GT**. Spend race credits on acceleration and top speed upgrades, and earn five career stars to unlock the **Arclight R**. Progress saves on your device without an account.

## Run locally

Open [flutter_app](flutter_app/README.md) as the Flutter project. Use an Android or iOS device with a WebView that supports WebGL 2. The app bundles the game, so you can run it without Unity, Node.js or a web server.

```sh
cd flutter_app
flutter pub get
flutter devices
flutter run
```

[Setup and deployment](docs/setup.md) · [Driving guide](docs/gameplay.md) · [Architecture](docs/architecture.md) · [Asset credits](docs/asset-licenses.md)

Local builds are in `releases/`. The separate Unity experiment is incomplete and excluded from the app, deployment files and Flutter source archive.
