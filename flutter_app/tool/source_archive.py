"""Create a portable project archive without app data, local SDK paths or signing keys."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
target = root.parent / "releases" / "Apex-Tide-Flutter.zip"
target.parent.mkdir(exist_ok=True)
include = ("lib", "assets", "engine/src", "engine/test", "test", "docs", "tool",
           "android/app/src", "android/gradle", "ios/Runner", "ios/RunnerTests",
           "ios/Runner.xcodeproj", "ios/Runner.xcworkspace")
files = ("README.md", ".gitignore", ".metadata", "analysis_options.yaml", "pubspec.yaml",
         "pubspec.lock", "android/.gitignore", "android/build.gradle.kts",
         "android/app/build.gradle.kts", "android/gradle.properties",
         "android/settings.gradle.kts", "android/gradlew", "android/gradlew.bat",
         "engine/package.json", "engine/package-lock.json", "engine/build.mjs",
         "ios/.gitignore", "ios/Flutter/AppFrameworkInfo.plist",
         "ios/Flutter/Release.xcconfig", "ios/Flutter/Debug.xcconfig")
paths = [root / name for name in files]
for folder in include:
    paths.extend(sorted((root / folder).rglob("*")))
with ZipFile(target, "w", compression=ZIP_DEFLATED, compresslevel=9) as archive:
    for path in paths:
        relative = path.relative_to(root)
        if path.is_dir() or path.is_symlink() or path.name.startswith("GeneratedPluginRegistrant"):
            continue
        if any(p in relative.parts for p in ("xcuserdata", "__pycache__", ".DS_Store")):
            continue
        if path.suffix in (".keystore", ".jks", ".p12", ".mobileprovision"):
            continue
        archive.write(path, Path("flutter_app") / relative)
with ZipFile(target) as archive:
    assert archive.testzip() is None
    assert archive.read("flutter_app/assets/game/apex.html") == (root/"assets/game/apex.html").read_bytes()
    print(f"{target.name} contains {len(archive.namelist())} files")
