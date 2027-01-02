# flutter-flavors on a starter project

Replaces everything after the "Starter projects" section of `SKILL.md`, except Phase 7, which step 7 runs in part.
Read `references/starter-contract.md` first, then the project's `docs/agents/addon-contract.md`. Add-on name:
`flavors`. Seams: none.

## What the starter already does

`AppEnv` reads `ENV` and `BRAND` from `--dart-define`, and `BRAND` selects a `BrandConfig` from
`lib/src/core/branding/brand_registry.dart`. A flavor only passes those two defines and gives the build its native
identity. So the add-on adds **none** of these:

- a `Flavor` enum, `getFlavor()`, `lib/flavors.dart` or a `WEB_FLAVOR` define: a second source of the environment;
- a rename of `main()` or a change to `lib/main.dart`, `runMainApp` or its `overrides` parameter;
- a run of the `flutter:*` or `ide:config` processors, and never a bare `flutter_flavorizr`.

## 1. Intake

Stop on a workspace (`melos.yaml`, or `workspace:` in the root `pubspec.yaml`), as Phase 0 does.

When `pubspec.yaml` has a `flavorizr:` block, `android/app/build.gradle.kts` has `productFlavors` or applies
`flavorizr.gradle.kts`, or `.claude/addons.json` has a `flavors` entry, do not install: go to
[Already installed](#already-installed). Do not use `rules/CATALOG.md` here: its Dart and IDE rules describe the
generic layout and flag a correct starter.

Ask, then show the resulting table and wait for a yes:

1. **Environments.** Default `dev` and `prod`, and say which one is production.
2. **Brands**, as a second, independent dimension: the ids in the brand registry. Default: environments only, with
   the `default` brand. This skill does not create brands.
3. **Identifiers** per brand (`applicationId`, `bundleId`). Production of the default brand keeps the current id
   **byte for byte**; other environments add `.<env>`. Get an explicit yes on this.
4. **Icon** per brand: a square PNG, 1024 px or more. The brand's own logo works as a placeholder when it is
   smaller, and looks blurred: say so.
Do not ask which platforms: configure each of `android/` and `ios/` that the project has. `default-flavor` applies
to all of them, so a build of a platform left without flavors fails.

**Flavor name:** `<env>` with one brand, `<brand>_<env>` with several. Lower snake case, and it must not start with
`test` (Gradle reserves it).

**Native app name:** the brand's `appName` in production, `<appName> <Env>` elsewhere (`Acme Dev`). Take `appName`
from the brand's `BrandConfig`, never from the user. Stop when it contains `"`, `$`, `\` or `//`: the tool writes
it unescaped into Kotlin and xcconfig files.

## 2. Dependency and configuration

`android/gradle.properties` must have `android.newDsl=false` when Android is configured: the generated Gradle
script needs the old DSL. Stop if it does not.

Edit `pubspec.yaml` (on Windows `flutter pub add` loses the `^` and pins the version):

```yaml
dev_dependencies:
  flutter_flavorizr: ^2.6.0

flutter:
  # The dev flavor of the default brand: a build without --flavor, CI included, takes it.
  default-flavor: dev
```

and add one entry per flavor at the end of the file:

```yaml
flavorizr:
  flavors:
    dev:
      app:
        name: "Acme Dev"
        icon: "assets/brands/default/logo.png"
      android:
        applicationId: "com.acme.app.dev"
      ios:
        bundleId: "com.acme.app.dev"
```

Leave out `android:` or `ios:` only when the project has no such folder. Then `flutter pub get`.

## 3. Native setup

Version 2.5 and later needs no Ruby or `xcodeproj` gem, on any OS: skip the generic prerequisite check. Run only
these, and only the line of a platform the project has:

```bash
dart run flutter_flavorizr -f -p android:buildGradle,android:flavorizrGradle,android:icons
dart run flutter_flavorizr -f -p assets:download,assets:extract,ios:xcconfig,ios:buildTargets,ios:schema,ios:plist,ios:dummyAssets,ios:icons,assets:clean
```

Then, in `android/app/src/main/AndroidManifest.xml`, set `android:label="@string/app_name"` by hand (the processor
for it rewrites the whole file). Check `git diff --stat`: nothing under `lib/` may have changed.

If a run stops midway, the native projects are half written. Show `git reset --hard HEAD && git clean -fd` as the
way back and ask before running it: it deletes untracked files.

## 4. Code

`<package>` is the `name` in `pubspec.yaml`. Run `dart format` on what you write.

**`flavors/<flavor>.json`**, committed, one per flavor, with these two keys and no other. `BRAND` is the registry
id (`default` for the default brand):

```json
{ "ENV": "dev", "BRAND": "default" }
```

**`lib/main_<flavor>.dart`**, one per flavor, identical. It calls `main()`, not `runMainApp()`, which would drop
the overrides passed there:

```dart
import 'package:<package>/main.dart' as app;

Future<void> main() => app.main();
```

**`test/flavors_test.dart`**. Set `_production`, and delete the checks of a platform the project does not have:

```dart
@Timeout(Duration(seconds: 5))
library;

import 'dart:convert';
import 'dart:io';

import 'package:<package>/src/core/branding/brand_registry.dart';
import 'package:flutter_test/flutter_test.dart';

/// The environment whose native name is the brand's name, with no suffix.
const _production = 'prod';

String _read(String path) => File(path).readAsStringSync();

void main() {
  final flavors = {
    for (final file in Directory('flavors').listSync().whereType<File>())
      if (file.path.endsWith('.json'))
        file.uri.pathSegments.last.replaceAll('.json', ''): file,
  };

  test('Given the Android flavors, Then each has its defines file', () {
    final configured = RegExp(r'create\("([^"]+)"\)')
        .allMatches(_read('android/app/flavorizr.gradle.kts'))
        .map((match) => match[1]);

    expect(configured, unorderedEquals(flavors.keys));
  });

  for (final MapEntry(key: flavor, value: file) in flavors.entries) {
    test('Given flavor $flavor, Then its entry point, defines and native '
        'names agree', () {
      final defines =
          jsonDecode(file.readAsStringSync()) as Map<String, dynamic>;
      expect(defines.keys, unorderedEquals(['ENV', 'BRAND']));
      expect(File('lib/main_$flavor.dart').existsSync(), isTrue);

      final env = defines['ENV'] as String;
      final appName = resolveBrand(defines['BRAND'] as String).appName;
      final name = env == _production
          ? appName
          : '$appName ${env[0].toUpperCase()}${env.substring(1)}';

      final android = RegExp(
        'create\\("$flavor"\\) \\{[^}]*?name = "app_name", value = "([^"]*)"',
      ).firstMatch(_read('android/app/flavorizr.gradle.kts'));
      expect(android?[1]?.replaceAll(r"\\'", "'"), name);

      for (final mode in ['Debug', 'Profile', 'Release']) {
        final ios = RegExp(
          r'^BUNDLE_DISPLAY_NAME=(.*?)\r?$',
          multiLine: true,
        ).firstMatch(_read('ios/Flutter/$flavor$mode.xcconfig'));
        expect(ios?[1], name);
      }
    });
  }
}
```

## 5. Commands and IDE

The flavor file comes after `dart_defines.json`, so its two keys win. The web has no `--flavor`:

```bash
flutter run --flavor <flavor> -t lib/main_<flavor>.dart --dart-define-from-file=dart_defines.json --dart-define-from-file=flavors/<flavor>.json
flutter build web -t lib/main_<flavor>.dart --dart-define-from-file=dart_defines.json --dart-define-from-file=flavors/<flavor>.json
```

The contract wants a yes before each of these, so name the file and ask:

- `.vscode/launch.json`: one configuration per flavor, with `program` and `args` as above (`--flavor` and its value
  as two entries of `args`). Write it by hand, keeping the configurations already there that still apply.
- `CLAUDE.md` `## Commands`: the run command with the two define files.
- The brand registry, when the user wants a brand that is not in it: they add the `BrandConfig` first.

CI needs no change: `default-flavor` covers its builds, and `tool/check.dart` runs no build.

## 6. Web

Nothing to configure: the defines select environment and brand, and `web/` keeps one name and icon for all.

## 7. Firebase, only when `firebase_core` is in `pubspec.yaml`

Run steps 1 to 4 of Phase 7 in `SKILL.md`. **Do not run step 5**: `main.dart` and `runMainApp` stay as they are.
Instead, inside the `--- Add-on initialisation` block of `lib/src/core/bootstrap/bootstrap.dart`, initialise
Firebase with the options chosen by `AppEnv.env` (and `AppEnv.brand` with several brands). Not `appFlavor`: on the
web it names the default flavor whatever the defines say.

## 8. Verify and finish

1. `dart run tool/check.dart`.
2. `flutter build web` for one flavor (`dart_defines.json.example` in place of `dart_defines.json` when the latter
   does not exist).
3. `flutter build apk --debug --flavor <flavor> -t lib/main_<flavor>.dart` when an Android SDK is installed;
   otherwise say it was not run. An iOS build needs a Mac: give the user the command and say it was not run.

Then the "When done" steps of `references/starter-contract.md`, and tell the user:

- The run commands, per flavor and platform.
- **A build without `--flavor` now takes the dev flavor**, release builds included: its id ends in `.dev`, where
  the same command gave the production id before. Release pipelines and launch configurations need `--flavor`.
  In Xcode, build a flavor's scheme: `Runner` now leaves the app name empty.
- **A flavor without its JSON file builds anyway**: `--flavor prod` alone has the production id, `ENV=dev` and the
  default brand. Nothing fails, so release commands must always pass both.
- The web build has one name and icon in `web/` for every flavor; the title inside the app follows the brand.

## Already installed

Check and report instead of installing. Fix only what the user picks.

| Check | Why |
|---|---|
| `lib/main.dart` calls `runMainApp`, which keeps its `overrides` parameter | flavors must not replace start-up |
| Each flavor has `flavors/<flavor>.json` with only `ENV` and `BRAND`, and `lib/main_<flavor>.dart` calling `main()` | other keys are a second source of configuration |
| `default-flavor` names the `dev` flavor of the default brand | CI and a plain `flutter run` need it |
| `test/flavors_test.dart` exists and passes | native names drift from `BrandConfig` |
| Launch configurations and documented commands pass the flavor file after `dart_defines.json` | the wrong environment ships |
| No `getFlavor()`, `lib/flavors.dart` or `WEB_FLAVOR` | two sources of the environment |
| `.claude/addons.json` has the `flavors` entry | the next add-on cannot see it |

A setup made by the generic path shows up here too. Report what differs and convert nothing without a yes.
