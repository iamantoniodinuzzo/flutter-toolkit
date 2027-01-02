# force-update-init on a starter project

Replaces everything after the "Starter projects" section of `SKILL.md`. Read `references/starter-contract.md` first,
then the project's `docs/agents/addon-contract.md`. Add-on name: `force-update`. Seam: `appVersionGateProvider`.

## What the starter already does

The core asks an `AppVersionGate` at start-up and on resume (never on the web) and covers the app with
`UpdateRequiredScreen` on `UpdateRequired(storeUrl)`. `Unknown`, and a check that throws, let the app in. The add-on
only supplies the gate. So it adds **none** of these:

- `force_update_helper`, `upgrader` or `pub_semver`: the seam needs no widget, and the comparison is a few lines;
- a `ForceUpdateWidget`, a dialog or a `navigatorKey`;
- a change to `App`, the router, a feature, `runMainApp` or the `appVersionDecisionProvider`.

## 1. Intake

When `.claude/addons.json` has a `force-update` entry, `lib/` already overrides `appVersionGateProvider`, or
`pubspec.yaml` has `force_update_helper` or `upgrader`, do not install: go to [Already installed](#already-installed).

Ask, then show the answers and wait for a yes:

1. **Where the required version comes from.**
   - *Remote JSON* (default): any HTTPS URL the team can edit, answering `{"required_version":"1.2.0"}`.
   - *Remote config*, only when a backend add-on that has one is in the manifest.
   - *Static value* in `AppEnv`: **to try the block screen only**. An installed build never sees a new value, so it
     cannot force anyone to update.
2. **Store button** on the block screen (default yes). It edits `update_required_screen.dart` and the core strings,
   which the contract allows only with this yes.

Also tell the user that iOS needs the numeric App Store Connect id as `APP_STORE_ID` (App Information; not the
bundle id, not a secret). Never invent one: blank means the app still blocks, with no button.

## 2. Dependencies

Write them into `pubspec.yaml` (on Windows `flutter pub add` loses the `^`), then `flutter pub get`:

```yaml
dependencies:
  http: ^1.6.0 # remote JSON only
  package_info_plus: ^10.2.2
  url_launcher: ^6.3.2 # store button only
```

## 3. Environment

Add to `AppEnv` (`REQUIRED_VERSION_URL` for the remote JSON, `REQUIRED_VERSION` for the static value, neither for
remote config):

```dart
  /// Numeric App Store Connect id of the iOS app.
  static const String appStoreId = String.fromEnvironment('APP_STORE_ID');

  /// Answers `{"required_version":"1.2.0"}`.
  static const String requiredVersionUrl = String.fromEnvironment(
    'REQUIRED_VERSION_URL',
  );
```

```dart
  /// To try the block screen: an installed build never sees a new value.
  static const String requiredVersion = String.fromEnvironment(
    'REQUIRED_VERSION',
  );
```

Add the same keys with empty values to `dart_defines.json.example`, and give the user the lines to add to their
`dart_defines.json`.

## 4. Code

Replace `<package>` with the name in `pubspec.yaml`, then run `dart format lib test` and sort the imports:
wrapping and `directives_ordering` follow the package name.

**`lib/src/core/app_version/version_comparison.dart`**

```dart
/// Whether [installed] is older than [minimum], comparing major.minor.patch.
/// A missing part counts as 0; a build number or a pre-release tag is ignored.
/// `null` when either is not a version.
bool? isOutdated(String installed, String minimum) {
  final have = _parts(installed);
  final need = _parts(minimum);
  if (have == null || need == null) return null;
  for (var i = 0; i < 3; i++) {
    if (have[i] != need[i]) return have[i] < need[i];
  }
  return false;
}

final _version = RegExp(
  r'^(\d{1,9})(?:\.(\d{1,9}))?(?:\.(\d{1,9}))?(?:[-+].*)?$',
);

List<int>? _parts(String version) {
  final match = _version.firstMatch(version.trim());
  if (match == null) return null;
  return [for (var i = 1; i <= 3; i++) int.parse(match[i] ?? '0')];
}
```

**`lib/src/core/app_version/version_app_gate.dart`**

```dart
import 'package:<package>/src/core/app_version/version_comparison.dart'
    show isOutdated;
import 'package:<package>/src/core/extension_points/app_version/app_version_gate.dart'
    show Allowed, AppVersionDecision, AppVersionGate, Unknown, UpdateRequired;
import 'package:<package>/src/core/extension_points/storage/key_value_store.dart'
    show KeyValueStore;
import 'package:<package>/src/core/logging/logger_service.dart'
    show LoggerService;
import 'package:<package>/src/core/platform/app_platform.dart' show AppPlatform;
import 'package:flutter/foundation.dart' show kDebugMode;
import 'package:package_info_plus/package_info_plus.dart' show PackageInfo;

/// Blocks a version older than the one [fetch] answers. The last answer is kept
/// in [store], so going offline does not lift a block.
class VersionAppGate implements AppVersionGate {
  VersionAppGate({
    required this.fetch,
    required this.installed,
    required this.platform,
    required this.appStoreId,
    required this.store,
    required this.logger,
    this.isDebug = kDebugMode,
  });

  static const storeKey = 'app_version.required';

  /// The required version, empty for none. Throws a [FormatException] when what
  /// was published cannot be read, anything else when it cannot be reached.
  final Future<String> Function() fetch;
  final Future<PackageInfo> Function() installed;
  final AppPlatform platform;
  final String appStoreId;
  final KeyValueStore store;
  final LoggerService logger;
  final bool isDebug;

  @override
  Future<AppVersionDecision> check() async {
    // A developer is never locked out of a debug build.
    if (isDebug) return const Allowed();
    // The core does not report what this throws, so it is logged here.
    try {
      final minimum = await _minimumVersion();
      if (minimum == null) return const Unknown();
      if (minimum.isEmpty) return const Allowed();
      final info = await installed();
      final outdated = isOutdated(info.version, minimum);
      if (outdated == null) {
        throw FormatException('not a version: ${info.version} or $minimum');
      }
      return outdated
          ? UpdateRequired(_storeUrl(info.packageName))
          : const Allowed();
    } catch (error, stackTrace) {
      logger.e('[app_version][core] check failed', error, stackTrace);
      return const Unknown();
    }
  }

  /// The published version, or else the last one read.
  Future<String?> _minimumVersion() async {
    try {
      final published = (await fetch()).trim();
      // A version is never older than itself: null here means not a version.
      if (published.isNotEmpty && isOutdated(published, published) == null) {
        throw FormatException('not a version: $published');
      }
      await _remember(published);
      return published;
    } on FormatException catch (error, stackTrace) {
      logger.e('[app_version][core] bad source', error, stackTrace);
    } catch (error, stackTrace) {
      logger.w('[app_version][core] source unreachable', error, stackTrace);
    }
    return store.getString(storeKey);
  }

  Future<void> _remember(String version) async {
    try {
      version.isEmpty
          ? await store.remove(storeKey)
          : await store.setString(storeKey, version);
    } catch (error, stackTrace) {
      logger.w('[app_version][core] not remembered', error, stackTrace);
    }
  }

  String _storeUrl(String packageName) {
    if (platform != AppPlatform.ios) {
      return 'https://play.google.com/store/apps/details?id=$packageName';
    }
    if (appStoreId.isEmpty) {
      logger.e('[app_version][core] APP_STORE_ID is empty');
      return '';
    }
    return 'https://apps.apple.com/app/id$appStoreId';
  }
}
```

**`lib/src/core/app_version/remote_required_version.dart`** (remote JSON only)

```dart
import 'dart:convert';

import 'package:http/http.dart' as http;

/// Reads `{"required_version":"1.2.0"}` from [url]. A [FormatException] is a
/// fault of what was published; anything else is the network.
Future<String> fetchRequiredVersion(String url) async {
  if (url.isEmpty) {
    throw const FormatException('REQUIRED_VERSION_URL is empty');
  }
  final response = await http
      .get(Uri.parse(url))
      .timeout(const Duration(seconds: 5));
  if (response.statusCode != 200) {
    throw FormatException('HTTP ${response.statusCode}');
  }
  return switch (jsonDecode(response.body)) {
    {'required_version': final String version} => version,
    _ => throw const FormatException('no required_version'),
  };
}
```

**`lib/src/core/app_version/app_version_override.dart`**

```dart
import 'package:<package>/src/core/app_version/remote_required_version.dart'
    show fetchRequiredVersion;
import 'package:<package>/src/core/app_version/version_app_gate.dart'
    show VersionAppGate;
import 'package:<package>/src/core/env/app_env.dart' show AppEnv;
import 'package:<package>/src/core/extension_points/app_version/app_version_providers.dart'
    show appVersionGateProvider;
import 'package:<package>/src/core/extension_points/storage/storage_providers.dart'
    show keyValueStoreProvider;
import 'package:<package>/src/core/logging/logging_providers.dart'
    show loggerServiceProvider;
import 'package:<package>/src/core/platform/app_platform.dart'
    show resolveAppPlatform;
import 'package:package_info_plus/package_info_plus.dart' show PackageInfo;

/// Replaces the core's always-allowed gate. Pass it to
/// `runMainApp(overrides: [...])`.
final appVersionOverride = appVersionGateProvider.overrideWith(
  (ref) => VersionAppGate(
    fetch: () => fetchRequiredVersion(AppEnv.requiredVersionUrl),
    installed: PackageInfo.fromPlatform,
    platform: resolveAppPlatform(),
    appStoreId: AppEnv.appStoreId,
    store: ref.watch(keyValueStoreProvider),
    logger: ref.watch(loggerServiceProvider),
  ),
);
```

The other two sources change only `fetch`, and need no `remote_required_version.dart`:

- static value: `fetch: () async => AppEnv.requiredVersion,`
- remote config: read the string `required_version` with the client the backend add-on set up. Answer an empty string
  when the key is not set, and let a network error through.

Then add `appVersionOverride` to the `overrides` list in `lib/main.dart`, after the entries already there, with its
import.

## 5. Android and iOS

In `android/app/src/main/AndroidManifest.xml`:

- Remote source: add `<uses-permission android:name="android.permission.INTERNET"/>` before `<application>`. The
  debug and profile manifests have it, so without this line only release builds fail to read the source.
- Store button: add this inside the existing `<queries>` element (never a second one), so the app can see what opens
  an `https` link:

```xml
        <intent>
            <action android:name="android.intent.action.VIEW"/>
            <category android:name="android.intent.category.BROWSABLE"/>
            <data android:scheme="https"/>
        </intent>
```

No iOS file to edit.

## 6. Store button (only with the yes of step 1)

Add `updateNow` to `lib/i18n/core/core_en.i18n.json` (`"Update"`) and `core_it.i18n.json` (`"Aggiorna"`), and to any
other language of the project, then `dart run slang`.

Replace `lib/src/core/extension_points/app_version/update_required_screen.dart`. When the project changed that screen,
add the button to its version instead.

```dart
import 'package:<package>/i18n/translations.g.dart'
    show BuildContextTranslationsExtension;
import 'package:<package>/src/core/extension_points/app_version/app_version_gate.dart'
    show UpdateRequired;
import 'package:<package>/src/core/extension_points/app_version/app_version_providers.dart'
    show appVersionDecisionProvider;
import 'package:<package>/src/core/logging/logging_providers.dart'
    show loggerServiceProvider;
import 'package:<package>/src/core/theme/app_tokens.dart' show AppTokens;
import 'package:<package>/src/core/widgets/app_primary_button.dart'
    show AppPrimaryButton;
import 'package:<package>/src/core/widgets/empty_state_view.dart'
    show EmptyStateView;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart' show LaunchMode, launchUrl;

/// Covers the whole app when the installed version is no longer allowed.
class UpdateRequiredScreen extends ConsumerWidget {
  const UpdateRequiredScreen({super.key});

  static const updateButtonKey = ValueKey('UpdateRequiredScreen.update');

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final storeUrl = switch (ref.watch(appVersionDecisionProvider).value) {
      UpdateRequired(:final storeUrl) => storeUrl,
      _ => '',
    };
    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: EmptyStateView(
                icon: Icons.system_update,
                message: context.t.core.updateRequiredTitle,
                subMessage: context.t.core.updateRequiredMessage,
              ),
            ),
            if (storeUrl.isNotEmpty)
              Padding(
                padding: const EdgeInsets.all(AppTokens.p24),
                child: AppPrimaryButton(
                  key: updateButtonKey,
                  label: context.t.core.updateNow,
                  onPressed: () async {
                    final opened = await launchUrl(
                      Uri.parse(storeUrl),
                      mode: LaunchMode.externalApplication,
                    );
                    if (!opened) {
                      ref
                          .read(loggerServiceProvider)
                          .e('[app_version][presentation] store not opened');
                    }
                  },
                ),
              ),
          ],
        ),
      ),
    );
  }
}
```

## 7. Tests

**`test/src/core/app_version/version_comparison_test.dart`**

```dart
@Timeout(Duration(seconds: 5))
library;

import 'package:<package>/src/core/app_version/version_comparison.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  for (final (installed, minimum, outdated) in <(String, String, bool?)>[
    ('1.0.0', '1.0.1', true),
    ('1.9.0', '1.10.0', true),
    ('2.0.0', '1.9.9', false),
    ('1.2.0', '1.2', false),
    ('1.2.0-dev+7', '1.2.0', false),
    ('1.2.0', 'soon', null),
    ('', '1.0.0', null),
    ('1.0.0', '1.0.0.1', null),
  ]) {
    test('Given "$installed" and minimum "$minimum", Then outdated is '
        '$outdated', () {
      expect(isOutdated(installed, minimum), outdated);
    });
  }
}
```

**`test/src/core/app_version/version_app_gate_test.dart`**

```dart
@Timeout(Duration(seconds: 5))
library;

import 'package:<package>/src/core/app_version/version_app_gate.dart';
import 'package:<package>/src/core/extension_points/app_version/app_version_gate.dart';
import 'package:<package>/src/core/extension_points/storage/in_memory_key_value_store.dart';
import 'package:<package>/src/core/platform/app_platform.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:package_info_plus/package_info_plus.dart';

import '../../mocks.dart';

class _ReadOnlyStore extends InMemoryKeyValueStore {
  @override
  Future<void> setString(String key, String value) async =>
      throw StateError('disk full');
}

void main() {
  late InMemoryKeyValueStore store;
  late MockLoggerService logger;

  /// What the source answers; null is unreachable.
  String? published;

  setUp(() {
    store = InMemoryKeyValueStore();
    logger = MockLoggerService();
    published = '2.0.0';
  });

  Future<AppVersionDecision> check({
    String installed = '1.0.0',
    AppPlatform platform = AppPlatform.android,
    String appStoreId = '123',
    bool isDebug = false,
  }) => VersionAppGate(
    fetch: () async => published ?? (throw StateError('unreachable')),
    installed: () async => PackageInfo(
      appName: 'App',
      packageName: 'com.acme.app',
      version: installed,
      buildNumber: '1',
    ),
    platform: platform,
    appStoreId: appStoreId,
    store: store,
    logger: logger,
    isDebug: isDebug,
  ).check();

  Matcher requiresUpdateFrom(String url) =>
      isA<UpdateRequired>().having((d) => d.storeUrl, 'storeUrl', url);

  const playStore =
      'https://play.google.com/store/apps/details?id=com.acme.app';

  test('Given an older version, Then the update is required', () async {
    expect(await check(), requiresUpdateFrom(playStore));
  });

  test('Given the required version, Then it is allowed', () async {
    expect(await check(installed: '2.0.0'), isA<Allowed>());
  });

  test('Given a debug build, Then it is never blocked', () async {
    expect(await check(isDebug: true), isA<Allowed>());
  });

  for (final (name, answer) in [
    ('an unreachable source', null),
    ('a malformed version', 'soon'),
  ]) {
    test('Given $name and nothing remembered, Then unknown', () async {
      published = answer;

      expect(await check(), isA<Unknown>());
    });

    test(
      'Given $name after a version was read, Then it still blocks',
      () async {
        await check();
        published = answer;

        expect(await check(), requiresUpdateFrom(playStore));
      },
    );
  }

  test(
    'Given the requirement is withdrawn, Then nothing is remembered',
    () async {
      await check();
      published = '';
      expect(await check(), isA<Allowed>());

      published = null;
      expect(await check(), isA<Unknown>());
    },
  );

  test(
    'Given a store that cannot write, Then the answer still counts',
    () async {
      store = _ReadOnlyStore();

      expect(await check(), requiresUpdateFrom(playStore));
    },
  );

  test('Given iOS, Then the link is the App Store one', () async {
    expect(
      await check(platform: AppPlatform.ios),
      requiresUpdateFrom('https://apps.apple.com/app/id123'),
    );
  });

  test('Given iOS with no store id, Then it blocks and reports it', () async {
    expect(
      await check(platform: AppPlatform.ios, appStoreId: ''),
      requiresUpdateFrom(''),
    );
    verify(() => logger.e(any(that: contains('APP_STORE_ID')))).called(1);
  });
}
```

**`test/src/core/app_version/remote_required_version_test.dart`** (remote JSON only)

```dart
@Timeout(Duration(seconds: 5))
library;

import 'package:<package>/src/core/app_version/remote_required_version.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

Future<String> _read(String body, [int status = 200]) => http.runWithClient(
  () => fetchRequiredVersion('https://example.com/version.json'),
  () => MockClient((_) async => http.Response(body, status)),
);

void main() {
  test('Given a published version, Then it is read', () async {
    expect(await _read('{"required_version":"1.2.0"}'), '1.2.0');
  });

  for (final (name, body, status) in [
    ('a missing file', '', 404),
    ('a page that is not JSON', '<html>', 200),
    ('a JSON without the key', '{"version":"1.2.0"}', 200),
  ]) {
    test('Given $name, Then it is a fault of the source', () async {
      await expectLater(_read(body, status), throwsFormatException);
    });
  }
}
```

**`test/src/core/app_version/update_button_test.dart`** (store button only)

```dart
@Timeout(Duration(seconds: 5))
library;

import 'package:<package>/src/core/extension_points/app_version/app_version_gate.dart';
import 'package:<package>/src/core/extension_points/app_version/app_version_providers.dart';
import 'package:<package>/src/core/extension_points/app_version/update_required_screen.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/pump_app.dart';

class _Blocks implements AppVersionGate {
  const _Blocks(this.storeUrl);

  final String storeUrl;

  @override
  Future<AppVersionDecision> check() async => UpdateRequired(storeUrl);
}

void main() {
  for (final (url, buttons) in [('https://example.com/store', 1), ('', 0)]) {
    testWidgets('Given the store URL "$url", Then $buttons update button', (
      tester,
    ) async {
      await pumpApp(
        tester,
        overrides: [appVersionGateProvider.overrideWithValue(_Blocks(url))],
      );
      await tester.pumpAndSettle();

      expect(find.byType(UpdateRequiredScreen), findsOneWidget);
      expect(
        find.byKey(UpdateRequiredScreen.updateButtonKey),
        findsNWidgets(buttons),
      );
    });
  }
}
```

## 8. Verify and finish

1. `dart run tool/check.dart`.
2. `flutter build web`: the new packages must compile there too.
3. `flutter build apk --release` when an Android SDK is installed; otherwise say it was not run. An iOS build needs a
   Mac: say it was not run.

Then the "When done" steps of `references/starter-contract.md`, and tell the user:

- The lines to add to `dart_defines.json`, and that release builds must pass that file.
- A debug build is never blocked: try the block screen with `flutter run --release` or `--profile`.
- Only the version name in `pubspec.yaml` is compared: a new build number alone changes nothing.
- Publish a required version **after** that version is live in both stores, or users are blocked with no update to get.
- To lift a block, publish a lower version or `{"required_version":""}`. Deleting the file or the key does not: the
  last version read still applies.
- The block survives a restart only with a persistent `KeyValueStore` add-on: the default one forgets it.
- With several brands, each iOS app has its own id (add `--dart-define=APP_STORE_ID=<id>` after the define files),
  and one URL sets one required version for all of them.
- Ship this in the first release: installs without it can never be blocked.

## Already installed

Check and report instead of installing. Fix only what the user picks.

| Check | Why |
|---|---|
| `lib/main.dart` passes the override to `runMainApp` | otherwise the gate that allows everything runs |
| No `force_update_helper`, `upgrader` or `ForceUpdateWidget` | a second prompt, outside the seam |
| With a store button: `APP_STORE_ID` has a value where iOS is built (read only that key) | blocked users get no button |
| With a store button: `<queries>` has the `https` `VIEW` intent | the store link may not be seen |
| Remote JSON: `REQUIRED_VERSION_URL` has a value where release builds are made (read only that key) | a fresh install is never blocked |
| Remote source: the main manifest has `INTERNET` | release builds never read the source |
| The gate's tests exist and pass | the block rules drift |
| `.claude/addons.json` has the `force-update` entry | the next add-on cannot see it |

A setup made by the generic path shows up here too. Report what differs and convert nothing without a yes.
