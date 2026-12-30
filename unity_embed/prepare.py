"""Generate the optional Unity host. The regular Flutter app stays independent."""
from pathlib import Path
import re
import shutil
import xml.etree.ElementTree as ET

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parent / "flutter_app"
HOST = HERE.parent / "flutter_unity"

SKIP = shutil.ignore_patterns(
    "build", ".gradle", ".kotlin", ".cxx", ".DS_Store", "*.iml", "local.properties",
    "ephemeral", "Pods", ".symlinks", "xcuserdata", "DerivedData", "*.jks", "*.keystore",
    "key.properties", "GeneratedPluginRegistrant.*", "Generated.xcconfig", "*.env",
    "flutter_export_environment.sh", "unityLibrary", ".last_build_id",
)


def once(text, before, after):
    if text.count(before) != 1:
        raise ValueError(f"Expected one Flutter project entry matching {before!r}")
    return text.replace(before, after)


def android(host):
    file = host / "settings.gradle.kts"
    file.write_text(file.read_text() + '\ninclude(":unityLibrary")\n')
    file = host / "build.gradle.kts"
    repo = 'flatDir { dirs(rootProject.file("unityLibrary/libs")) }'
    file.write_text(once(file.read_text(), "mavenCentral()", "mavenCentral()\n        " + repo))
    file = host / "app/build.gradle.kts"
    source = once(file.read_text(), "minSdk = flutter.minSdkVersion",
                  "minSdk = maxOf(flutter.minSdkVersion, 25)")
    source = once(source, "ndkVersion = flutter.ndkVersion",
                  'ndkVersion = "28.2.13676358"')
    source = once(source, "android {", '''android {
    androidResources {
        val streams = providers.gradleProperty("unityStreamingAssets")
            .getOrElse("").split(',').map { it.trim() }.filter { it.isNotEmpty() }
        noCompress += listOf(".unity3d", ".ress", ".resource", ".obb", ".bundle", ".unityexp") + streams
    }
''')
    file.write_text(source + '\ndependencies { implementation(project(":unityLibrary")) }\n')
    file = host / "gradle.properties"
    source = file.read_text().replace("android.builtInKotlin=false", "android.builtInKotlin=true")
    file.write_text(source + "\nunityStreamingAssets=\n")
    manifest = host / "app/src/main/AndroidManifest.xml"
    path = "{http://schemas.android.com/apk/res/android}"
    activity = ET.parse(manifest).find("application/activity")
    changes = set(activity.get(path + "configChanges", "").split("|"))
    if not {"orientation", "screenLayout", "screenSize", "keyboardHidden"} <= changes:
        raise ValueError("The main Activity must handle orientation changes for Unity")
    if not activity.get(path + "screenOrientation", "").lower().endswith("landscape"):
        raise ValueError("Expected landscape orientation on MainActivity")
    (host / "unityLibrary").mkdir(exist_ok=True)


def ios(host):
    # The workspace provides the framework product. Match it by product path
    # so Xcode can infer the build dependency across projects.
    space = host / "Runner.xcworkspace/contents.xcworkspacedata"
    ref = '<FileRef location="group:unityLibrary/Unity-iPhone.xcodeproj"/>'
    space.write_text(once(space.read_text(), "</Workspace>", f"   {ref}\n</Workspace>"))
    file = host / "Runner.xcodeproj/project.pbxproj"
    pbx = file.read_text()
    if pbx.index("/* Thin Binary */,") < pbx.index("/* Embed Frameworks */,"):
        raise ValueError("In Runner, move Thin Binary after Embed Frameworks")

    framework = "UnityFramework.framework"
    product, link, embed = (f"A9E17D{number:018X}" for number in (1, 2, 3))
    marker = "/* Begin PBXFileReference section */"
    pbx = once(pbx, marker, marker + f'''
        {product} /* {framework} */ = {{isa = PBXFileReference; explicitFileType = wrapper.framework; path = {framework}; sourceTree = BUILT_PRODUCTS_DIR; }};''')
    build_files = []
    for phase, key, attrs in (
        ("Frameworks", link, ""),
        ("Embed Frameworks", embed, "settings = {ATTRIBUTES = (CodeSignOnCopy, RemoveHeadersOnCopy, ); }; "),
    ):
        label = f"{key} /* {framework} in {phase} */"
        build_files.append(f"        {label} = {{isa = PBXBuildFile; fileRef = {product}; {attrs}}};")
        target = re.search(r"/\* " + phase + r" \*/ = \{[^}]*?files = \(", pbx)
        if not target:
            raise ValueError(f"Missing {phase} phase")
        pbx = pbx[:target.end()] + f"\n                {label}," + pbx[target.end():]
    marker = "/* Begin PBXBuildFile section */"
    pbx = once(pbx, marker, marker + "\n" + "\n".join(build_files))
    products = "/* Products */,"
    pbx = once(pbx, products, products + f"\n                {product} /* {framework} */,")
    file.write_text(pbx)
    (host / "unityLibrary").mkdir(exist_ok=True)


def prepare(dest=HOST):
    marker = dest / ".apex-unity-host"
    if dest.is_symlink() or (dest.exists() and not marker.is_file() and any(dest.iterdir())):
        raise ValueError(f"Refusing to overwrite unmanaged directory {dest}")
    dest.mkdir(exist_ok=True)
    if not marker.exists():
        for platform in ("android", "ios"):
            shutil.copytree(SOURCE / platform, dest / platform, ignore=SKIP)
        android(dest / "android")
        ios(dest / "ios")
        marker.write_text("Generated by unity_embed/prepare.py\n")
        (dest / ".gitignore").write_text("*\n")
    # Preserve native exports, signing configuration and IDE adjustments on reruns.
    for name in ("lib", "assets", "test"):
        shutil.copytree(SOURCE / name, dest / name, dirs_exist_ok=True, ignore=SKIP)
    for name in (".metadata", "analysis_options.yaml", "pubspec.lock"):
        if (SOURCE / name).is_file() and (name != "pubspec.lock" or not (dest / name).exists()):
            shutil.copy2(SOURCE / name, dest / name)
    yaml = (SOURCE / "pubspec.yaml").read_text()
    yaml = once(yaml, "\ndependencies:\n", "\ndependencies:\n  flutter_embed_unity: 2.2.1\n")
    (dest / "pubspec.yaml").write_text(yaml)
    shutil.copy2(HERE / "native.dart.in", dest / "lib/game_bridge/native.dart")
    shutil.copy2(HERE / "native_test.dart.in", dest / "test/native_test.dart")


if __name__ == "__main__":
    prepare()
    print(f"Prepared {HOST}. Run flutter pub get there and export the Unity project.")
