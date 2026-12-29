# sentry-init on a starter project

Replaces Phases 0 to 7 of `SKILL.md`. Read `references/starter-contract.md` first, then the project's
`docs/agents/addon-contract.md`. Add-on name: `sentry`. Seams: `crashReporterProvider`,
`routerObserversProvider`.

## What the starter already does

`LoggerService` sends `e` and `f` to the `CrashReporter` and turns an expected error into a breadcrumb.
`AsyncErrorObserver` and `registerErrorHandlers` bring async and Flutter errors to it. So the add-on is one
`CrashReporter` plus the SDK start-up, and it adds **none** of these, each of which reports twice:

- an `AsyncErrorLogger`, an `ErrorLogger` or a logger decorator;
- `FlutterError.onError` or `PlatformDispatcher.instance.onError` hooks;
- an edit to a feature file or to the `GoRouter` constructor.

A `catch` that rethrows does not report (`docs/agents/logging.md`).

## 1. Intake

When `pubspec.yaml` already has `sentry_flutter`, or `.claude/addons.json` has a `sentry` entry, do not install:
go to [Already installed](#already-installed).

A Sentry account and Flutter project must exist. Ask one thing: performance monitoring, **off by default**
(table in `references/event-filtering-and-sampling.md`). If on, set `tracesSampleRate`, and
`profilesSampleRate` on iOS only, in the `SentryFlutter.init` options.

The DSN goes in `dart_defines.json` (the user pastes it: starter hooks block agent edits to that file) and the
environment is `AppEnv.env`. Do not ask for either.

## 2. Dependency

Add to `dependencies` in `pubspec.yaml`, then run `flutter pub get`:

```yaml
  sentry_flutter: ^9.30.1
```

Edit the file rather than `flutter pub add`: on Windows the `^` is lost on the way to `flutter.bat` and the
version gets pinned. Stay on 9.x, with the newest 9.x pub offers as the lower bound: 10.x needs iOS 15 and drops CocoaPods, above the template's iOS 12
target. No `sentry_dart_plugin`: uploading symbols is a follow-up, not part of this install.

## 3. Code

`<package>` is the `name` in `pubspec.yaml`. Keep imports sorted (`directives_ordering` is on) and run
`dart format` on what you write.

**`lib/src/core/env/app_env.dart`**, inside `AppEnv`:

```dart
  /// Sentry project DSN. Empty: Sentry does not start.
  static const String sentryDsn = String.fromEnvironment('SENTRY_DSN');

  /// Set to `true` to report from a debug session.
  static const bool sentryDebugReporting = bool.fromEnvironment(
    'SENTRY_DEBUG_REPORTING',
  );
```

**`dart_defines.json.example`**: add `"SENTRY_DSN": ""` and `"SENTRY_DEBUG_REPORTING": ""`.

**`lib/src/core/logging/sentry_gate.dart`**

```dart
/// Whether Sentry starts. A debug session stays out unless asked for: a Dart
/// `beforeSend` alone does not stop the JavaScript SDK on the web.
bool shouldStartSentry({
  required String dsn,
  required bool isDebug,
  required bool debugReporting,
}) => dsn.isNotEmpty && (!isDebug || debugReporting);
```

**`lib/src/core/logging/sentry_crash_reporter.dart`**

```dart
import 'dart:async';

import 'package:<package>/src/core/logging/crash_reporter.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

/// Sends what the core reports to Sentry.
class SentryCrashReporter implements CrashReporter {
  const SentryCrashReporter(this._hub);

  final Hub _hub;

  @override
  void recordError(
    Object error,
    StackTrace? stackTrace, {
    required bool fatal,
  }) {
    unawaited(
      _hub.captureException(
        error,
        stackTrace: stackTrace,
        withScope: fatal ? (scope) => scope.level = SentryLevel.fatal : null,
      ),
    );
  }

  @override
  void addBreadcrumb(String message, {String? category}) {
    unawaited(
      _hub.addBreadcrumb(Breadcrumb(message: message, category: category)),
    );
  }

  @override
  void setUser(String? id) {
    final user = id == null ? null : SentryUser(id: id);
    unawaited(
      Future<void>.sync(
        () => _hub.configureScope((scope) => scope.setUser(user)),
      ),
    );
  }
}
```

**`lib/src/core/bootstrap/bootstrap.dart`**: inside the `--- Add-on initialisation` block, above its closing
line:

```dart
  final startSentry = shouldStartSentry(
    dsn: AppEnv.sentryDsn,
    isDebug: kDebugMode,
    debugReporting: AppEnv.sentryDebugReporting,
  );
  if (startSentry) {
    // No appRunner: runApp is called below, in the same zone as the binding.
    await SentryFlutter.init(
      (options) => options
        ..dsn = AppEnv.sentryDsn
        ..environment = AppEnv.env
        ..considerInAppFramesByDefault = false
        ..addInAppInclude('<package>'),
    );
    overrides = [
      ...overrides,
      crashReporterProvider.overrideWithValue(
        SentryCrashReporter(HubAdapter()),
      ),
      routerObserversProvider.overrideWithValue([SentryNavigatorObserver()]),
    ];
  }
```

and at the end of `runMainApp`, `SentryWidget` below the provider scope (above the scope, `riverpod_lint`
reports `missing_provider_scope` and the starter forbids `ignore` comments):

```dart
  runApp(
    UncontrolledProviderScope(
      container: container,
      // Below the scope: riverpod_lint wants the scope at the root.
      child: startSentry ? SentryWidget(child: const App()) : const App(),
    ),
  );
```

New imports there: `AppEnv`, `crashReporterProvider`, `SentryCrashReporter`, `shouldStartSentry`,
`routerObserversProvider` (from `core/routing/app_router.dart`), `kDebugMode` from
`package:flutter/foundation.dart`, and `package:sentry_flutter/sentry_flutter.dart`.

`runMainApp`'s signature and `lib/main.dart` do not change. Leave `sendDefaultPii` at its default, false.

## 4. Tests

**`test/src/core/logging/sentry_gate_test.dart`**

```dart
@Timeout(Duration(seconds: 5))
library;

import 'package:<package>/src/core/logging/sentry_gate.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  for (final (dsn, isDebug, debugReporting, starts) in [
    ('', false, false, false),
    ('', true, true, false),
    ('https://key@example.invalid/1', false, false, true),
    ('https://key@example.invalid/1', true, false, false),
    ('https://key@example.invalid/1', true, true, true),
  ]) {
    test(
      'Given dsn "$dsn", debug $isDebug, reporting $debugReporting, '
      'Then Sentry starts: $starts',
      () {
        expect(
          shouldStartSentry(
            dsn: dsn,
            isDebug: isDebug,
            debugReporting: debugReporting,
          ),
          starts,
        );
      },
    );
  }
}
```

**`test/src/core/logging/sentry_crash_reporter_test.dart`**

```dart
@Timeout(Duration(seconds: 5))
library;

import 'package:<package>/src/core/logging/sentry_crash_reporter.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

class _MockHub extends Mock implements Hub {}

class _MockScope extends Mock implements Scope {}

void main() {
  late _MockHub hub;
  late SentryCrashReporter reporter;

  setUpAll(() {
    registerFallbackValue(Breadcrumb());
    registerFallbackValue(SentryUser(id: 'fallback'));
  });

  setUp(() {
    hub = _MockHub();
    reporter = SentryCrashReporter(hub);
    when(
      () => hub.captureException(
        any<Object>(),
        stackTrace: any<Object?>(named: 'stackTrace'),
        withScope: any(named: 'withScope'),
      ),
    ).thenAnswer((_) async => const SentryId.empty());
    when(() => hub.addBreadcrumb(any())).thenAnswer((_) async {});
  });

  ScopeCallback? capturedScopeCallback() =>
      verify(
            () => hub.captureException(
              any<Object>(),
              stackTrace: any<Object?>(named: 'stackTrace'),
              withScope: captureAny(named: 'withScope'),
            ),
          ).captured.single
          as ScopeCallback?;

  test('Given a fatal error, Then the event level is fatal', () async {
    reporter.recordError(StateError('boom'), StackTrace.empty, fatal: true);

    final scope = _MockScope();
    await capturedScopeCallback()!(scope);
    verify(() => scope.level = SentryLevel.fatal).called(1);
  });

  test('Given a non-fatal error, Then the scope is left alone', () {
    reporter.recordError(StateError('boom'), StackTrace.empty, fatal: false);

    expect(capturedScopeCallback(), isNull);
  });

  test('Given a breadcrumb, Then message and category reach the hub', () {
    reporter.addBreadcrumb('signed in', category: 'auth');

    final crumb =
        verify(() => hub.addBreadcrumb(captureAny())).captured.single
            as Breadcrumb;
    expect(crumb.message, 'signed in');
    expect(crumb.category, 'auth');
  });

  for (final id in <String?>['user-1', null]) {
    test('Given user id $id, Then the scope gets it', () async {
      final scope = _MockScope();
      when(() => scope.setUser(any())).thenAnswer((_) async {});
      when(() => hub.configureScope(any())).thenAnswer((invocation) {
        final callback =
            invocation.positionalArguments.single as ScopeCallback;
        return callback(scope);
      });

      reporter.setUser(id);
      await pumpEventQueue();

      final user =
          verify(() => scope.setUser(captureAny())).captured.single
              as SentryUser?;
      expect(user?.id, id);
    });
  }
}
```

## 5. Verify and finish

`dart run tool/check.dart`, then `flutter build web`. The add-on adds no annotated code; if generated files
need rebuilding anyway, use the one command in `references/codegen.md`.

Then the "When done" steps of `references/starter-contract.md`, and tell the user:

- How to send a test event: put the DSN in `dart_defines.json`, run
  `flutter run --dart-define-from-file=dart_defines.json --dart-define=SENTRY_DEBUG_REPORTING=true` and
  trigger an unexpected error.
- An empty DSN, or a debug run without the flag, starts no Sentry at all.
- Not verified: in a release web build, Sentry's JavaScript handlers may report an unhandled error that
  `CrashReporter` reports too. Check the first real events.
- Optional follow-ups, **offer and do not do**: web feedback widget (the generic helper uses `dart:js` with an
  `ignore` comment, which the starter's guards reject) and release/CI upload of source maps and symbols
  (`references/release-uploads.md`).

## Already installed

Check and report instead of installing. A generic-path install on a starter project shows up here too.

| Check | Why |
|---|---|
| `SentryFlutter.init` is reached only through `shouldStartSentry` | debug sessions would report |
| No logger decorator, `AsyncErrorLogger` or global error hook beside `CrashReporter` | double reports |
| `crashReporterProvider` and `routerObserversProvider` are both overridden | errors or navigation go missing |
| `dart_defines.json.example` has the keys with empty values | a committed DSN is a leak |
| `.claude/addons.json` has the `sentry` entry | the next add-on cannot see who owns the two seams |
