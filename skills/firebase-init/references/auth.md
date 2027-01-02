# firebase-init: set-up and Auth (always)

Replace `<package>` with the `name` in `pubspec.yaml`. After writing Dart files run `dart format lib test` and keep
imports sorted (`directives_ordering` is on): wrapping and order follow the package name.

## 1. Dependencies

Write them into `pubspec.yaml`, then `flutter pub get` (on Windows `flutter pub add` loses the `^` and pins the
version). Add only the products chosen:

```yaml
dependencies:
  firebase_core: ^5.3.0
  firebase_auth: ^7.2.0
  cloud_firestore: ^7.3.0 # Firestore
  firebase_storage: ^14.2.0 # Storage
  firebase_remote_config: ^7.2.0 # Remote Config
  firebase_messaging: ^17.2.0 # Messaging

dev_dependencies:
  fake_cloud_firestore: ^4.5.0 # Firestore
  firebase_auth_mocks: ^0.16.0
  firebase_core_platform_interface: ^8.2.0
  mock_exceptions: ^0.8.2
```

## 2. Options file

No file under `lib/` is written before this one exists: the code below does not compile without it.

The file lives in `lib/src/core/firebase/`. A real project's is `firebase_options.g.dart`: FlutterFire writes an
`ignore_for_file` comment, which a starter guard rejects everywhere except in generated files. The emulator-only one
is `firebase_options_demo.dart`, because it is written by hand and the starter's hook blocks edits to `*.g.dart`.

**Real project.** The user runs this, because it needs their login (`firebase login`, and
`dart pub global activate flutterfire_cli` once). List only the platforms the project has:

```bash
flutterfire configure --project=<project-id> --out=lib/src/core/firebase/firebase_options.g.dart --platforms=android,ios,web
```

With flavors, one Firebase project and one run per environment, each with its own files:
`--out=lib/src/core/firebase/firebase_options_<env>.g.dart`, `--android-package-name` and `--ios-bundle-id` of that
flavor, `--android-out=android/app/src/<flavor>/google-services.json` and
`--ios-out=ios/flavors/<flavor>/GoogleService-Info.plist`.

**Emulator only (no Firebase project yet).** Write `firebase_options_demo.dart` yourself. A project id that starts
with `demo-` never reaches a real backend: use `demo-` and the package name with `-` for `_`, and keep the platforms
the project has. With flavors, this one file serves every environment.
To go real later: run `flutterfire configure` as above, point the import in `firebase_setup.dart`
at the generated file and delete this one.

```dart
// Placeholder options for the local emulator suite. For a real project, run
// `flutterfire configure`, import the file it writes and delete this one.
import 'package:firebase_core/firebase_core.dart' show FirebaseOptions;
import 'package:flutter/foundation.dart'
    show TargetPlatform, defaultTargetPlatform, kIsWeb;

class DefaultFirebaseOptions {
  static FirebaseOptions get currentPlatform {
    if (kIsWeb) return web;
    return switch (defaultTargetPlatform) {
      TargetPlatform.android => android,
      TargetPlatform.iOS => ios,
      _ => throw UnsupportedError('Firebase is not set up for this platform.'),
    };
  }

  static const FirebaseOptions web = FirebaseOptions(
    apiKey: 'ADemoProjectApiKey000000000000000000000',
    appId: '1:1:web:1',
    messagingSenderId: '1',
    projectId: 'demo-app',
    authDomain: 'demo-app.firebaseapp.com',
    storageBucket: 'demo-app.appspot.com',
  );

  static const FirebaseOptions android = FirebaseOptions(
    apiKey: 'ADemoProjectApiKey000000000000000000000',
    appId: '1:1:android:1',
    messagingSenderId: '1',
    projectId: 'demo-app',
    storageBucket: 'demo-app.appspot.com',
  );

  static const FirebaseOptions ios = FirebaseOptions(
    apiKey: 'ADemoProjectApiKey000000000000000000000',
    appId: '1:1:ios:1',
    messagingSenderId: '1',
    projectId: 'demo-app',
    storageBucket: 'demo-app.appspot.com',
  );
}
```

## 3. Native projects and `.gitignore`

- **iOS** (`ios/` present, with the yes from intake): Firebase needs iOS 15. Set every `IPHONEOS_DEPLOYMENT_TARGET`
  in `ios/Runner.xcodeproj/project.pbxproj` to `15.0`, the same in `ios/Flutter/AppFrameworkInfo.plist`
  (`MinimumOSVersion`) and in a `Podfile` when there is one. Devices below iOS 15 stop getting updates.
- **Android**: Firebase needs `minSdk` 24. In `android/app/src/debug/AndroidManifest.xml` add
  `<application android:usesCleartextTraffic="true"/>` inside `<manifest>`, so a debug build reaches the emulator.
  Never in the main manifest.
- **`.gitignore`** (real project, with the yes from intake): remove the lines that ignore `google-services.json` and
  `GoogleService-Info.plist`, and check that no other rule matches them or the options file
  (`git check-ignore -v <path>`). They hold client identifiers, not secrets, and CI builds from a fresh checkout.
  Access is limited by security rules and by restricting the API keys in Google Cloud.

## 4. Environment

Add to `AppEnv` in `lib/src/core/env/app_env.dart`:

```dart
  /// Host of the local Firebase emulator suite, for example `localhost`. Empty:
  /// the app uses the real project.
  static const String firebaseEmulatorHost = String.fromEnvironment(
    'FIREBASE_EMULATOR_HOST',
  );
```

Add `"FIREBASE_EMULATOR_HOST": ""` to `dart_defines.json.example`. Give the user the line for their
`dart_defines.json`; starter hooks block agent edits to that file.

## 5. Core files

**`lib/src/core/firebase/firebase_providers.dart`**: keep only the providers of the chosen products.

```dart
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:firebase_remote_config/firebase_remote_config.dart';
import 'package:firebase_storage/firebase_storage.dart';
import 'package:riverpod_annotation/riverpod_annotation.dart';

part 'firebase_providers.g.dart';

// One provider per SDK singleton, so a test overrides it with a fake.

@Riverpod(keepAlive: true)
FirebaseAuth firebaseAuth(Ref ref) => FirebaseAuth.instance;

@Riverpod(keepAlive: true)
FirebaseFirestore firebaseFirestore(Ref ref) => FirebaseFirestore.instance;

@Riverpod(keepAlive: true)
FirebaseStorage firebaseStorage(Ref ref) => FirebaseStorage.instance;

@Riverpod(keepAlive: true)
FirebaseRemoteConfig firebaseRemoteConfig(Ref ref) =>
    FirebaseRemoteConfig.instance;

@Riverpod(keepAlive: true)
FirebaseMessaging firebaseMessaging(Ref ref) => FirebaseMessaging.instance;
```

**`lib/src/core/firebase/firebase_setup.dart`**: drop the Firestore and Storage lines and imports when not chosen.
With flavors, import each options file with a prefix and choose by `AppEnv.env` (never `appFlavor`: on the web it
names the default flavor whatever the defines say).
Emulator only, the options import is `firebase_options_demo.dart`.

```dart
import 'package:<package>/src/core/env/app_env.dart' show AppEnv;
import 'package:<package>/src/core/firebase/firebase_options.g.dart'
    show DefaultFirebaseOptions;
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_storage/firebase_storage.dart';

/// Starts Firebase and, when `FIREBASE_EMULATOR_HOST` is set, points the SDKs
/// at the local emulator suite before anything reads them.
Future<void> startFirebase() async {
  const host = AppEnv.firebaseEmulatorHost;
  // A release web build otherwise forgets the emulator, and with it the
  // session, on reload.
  if (host.isNotEmpty) FirebaseAuth.persistWebEmulatorOrigin = true;

  await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);

  if (host.isEmpty) return;
  await FirebaseAuth.instance.useAuthEmulator(host, 9099);
  FirebaseFirestore.instance.useFirestoreEmulator(host, 8080);
  await FirebaseStorage.instance.useStorageEmulator(host, 9199);
}
```

**`lib/src/core/firebase/backend_exception.dart`**

```dart
import 'package:<package>/src/core/errors/app_exception.dart' show AppException;

/// A Firebase failure that no feature has its own exception for. It carries a
/// core error key, so the UI shows localized copy and sees no Firebase type.
final class BackendException extends AppException {
  const BackendException(
    super.errorKey,
    super.message, {
    super.cause,
    super.stackTrace,
  });
}
```

Then write `firebase.json` at the project root, or merge the `emulators` key into the one `flutterfire configure`
wrote. Keep only the chosen products:

```json
{
  "emulators": {
    "auth": { "port": 9099 },
    "firestore": { "port": 8080 },
    "storage": { "port": 9199 }
  }
}
```

Run the build command in `CLAUDE.md` (`dart run build_runner build --delete-conflicting-outputs`).

## 6. Bootstrap

In `lib/src/core/bootstrap/bootstrap.dart`, inside the `--- Add-on initialisation` block, above its closing line and
above any add-on that needs Firebase:

```dart
  await startFirebase();
```

with `import 'package:<package>/src/core/firebase/firebase_setup.dart' show startFirebase;`.

## 7. Repository

**`lib/src/features/authentication/data/repositories/firebase_auth_repository.dart`**

```dart
import 'package:<package>/src/core/errors/core_error_keys.dart'
    show CoreErrorKeys;
import 'package:<package>/src/core/firebase/backend_exception.dart'
    show BackendException;
import 'package:<package>/src/features/authentication/data/models/app_user_model.dart'
    show AppUserModel;
import 'package:<package>/src/features/authentication/domain/entities/app_user.dart'
    show AppUser;
import 'package:<package>/src/features/authentication/domain/exceptions/auth_exception.dart'
    show InvalidCredentialsException, UserDisabledException;
import 'package:<package>/src/features/authentication/domain/repositories/auth_repository.dart'
    show AuthRepository;
import 'package:firebase_auth/firebase_auth.dart';

/// The session held by Firebase Auth, which restores it after a restart.
class FirebaseAuthRepository implements AuthRepository {
  const FirebaseAuthRepository(this._auth);

  final FirebaseAuth _auth;

  @override
  AppUser? get currentUser => _toUser(_auth.currentUser);

  // Firebase hands the current user to a new listener first.
  @override
  Stream<AppUser?> watchUser() => _auth
      .authStateChanges()
      .map(_toUser)
      .handleError(
        (Object error, StackTrace stackTrace) => Error.throwWithStackTrace(
          _toException(error as FirebaseException, stackTrace),
          stackTrace,
        ),
        test: (error) => error is FirebaseException,
      );

  @override
  Future<void> signInWithEmailAndPassword({
    required String email,
    required String password,
  }) => _guard(
    () => _auth.signInWithEmailAndPassword(
      email: email.trim(),
      password: password,
    ),
  );

  @override
  Future<void> signOut() => _guard(_auth.signOut);

  Future<void> _guard(Future<void> Function() operation) async {
    try {
      await operation();
    } on FirebaseException catch (error, stackTrace) {
      Error.throwWithStackTrace(_toException(error, stackTrace), stackTrace);
    }
  }

  AppUser? _toUser(User? user) => user == null
      ? null
      : AppUserModel(
          user.uid,
          // An account made with a phone number or a social login can have none.
          user.email ?? '',
          displayName: user.displayName,
        ).toEntity();

  Exception _toException(FirebaseException error, StackTrace stackTrace) =>
      switch (error.code) {
        // Which of these arrives depends on the platform and on the project's
        // email enumeration protection.
        'invalid-credential' ||
        'invalid-login-credentials' ||
        'wrong-password' ||
        'user-not-found' ||
        'invalid-email' => InvalidCredentialsException(
          cause: error,
          stackTrace: stackTrace,
        ),
        'user-disabled' => UserDisabledException(
          cause: error,
          stackTrace: stackTrace,
        ),
        final code => BackendException(
          switch (code) {
            'network-request-failed' => CoreErrorKeys.noConnection,
            'too-many-requests' => CoreErrorKeys.notAllowed,
            'user-token-expired' => CoreErrorKeys.sessionExpired,
            _ => CoreErrorKeys.generic,
          },
          'Firebase Auth failed: $code',
          cause: error,
          stackTrace: stackTrace,
        ),
      };
}
```

In `data/repositories/in_memory_auth_repository.dart` change **only the body** of `authRepository`, and its imports
(`firebaseAuthProvider`, `FirebaseAuthRepository`). The provider stays in that file: `application/` imports it from
there. Keep `InMemoryAuthRepository`, which the starter's tests use. Rebuild with build_runner.

```dart
/// The repository the app uses. Returns the abstract type: this body is the
/// one place that names the implementation.
@Riverpod(keepAlive: true)
AuthRepository authRepository(Ref ref) =>
    FirebaseAuthRepository(ref.watch(firebaseAuthProvider));
```

## 8. Tests

**`test/src/features/authentication/data/repositories/firebase_auth_repository_test.dart`**

```dart
@Timeout(Duration(seconds: 5))
library;

import 'package:<package>/src/core/errors/core_error_keys.dart';
import 'package:<package>/src/core/errors/error_key.dart';
import 'package:<package>/src/core/firebase/backend_exception.dart';
import 'package:<package>/src/core/firebase/firebase_providers.dart';
import 'package:<package>/src/features/authentication/data/repositories/firebase_auth_repository.dart';
import 'package:<package>/src/features/authentication/data/repositories/in_memory_auth_repository.dart';
import 'package:<package>/src/features/authentication/domain/entities/app_user.dart';
import 'package:<package>/src/features/authentication/domain/exceptions/auth_exception.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_auth_mocks/firebase_auth_mocks.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mock_exceptions/mock_exceptions.dart';

import '../../../../helpers/provider_container.dart';

const _demo = AppUser('u1', 'demo@example.com', displayName: 'Demo');

MockFirebaseAuth _auth({bool signedIn = false}) => MockFirebaseAuth(
  signedIn: signedIn,
  mockUser: MockUser(uid: 'u1', email: _demo.email, displayName: 'Demo'),
);

Matcher _backend(ErrorKey key) =>
    isA<BackendException>().having((e) => e.errorKey, 'errorKey', key);

void main() {
  Future<void> signIn(FirebaseAuthRepository repository) => repository
      .signInWithEmailAndPassword(email: _demo.email, password: 'password');

  test(
    'Given a listener, When the session changes, Then it gets every user',
    () async {
      final repository = FirebaseAuthRepository(_auth());
      final users = <AppUser?>[];
      final subscription = repository.watchUser().listen(users.add);
      addTearDown(subscription.cancel);

      await signIn(repository);
      await repository.signOut();
      await pumpEventQueue();

      expect(users, [null, _demo, null]);
    },
  );

  test('Given a restored session, Then the current user is known', () {
    final repository = FirebaseAuthRepository(_auth(signedIn: true));

    expect(repository.currentUser, _demo);
  });

  for (final (code, matcher) in <(String, Matcher)>[
    ('invalid-credential', isA<InvalidCredentialsException>()),
    ('invalid-login-credentials', isA<InvalidCredentialsException>()),
    ('wrong-password', isA<InvalidCredentialsException>()),
    ('user-not-found', isA<InvalidCredentialsException>()),
    ('invalid-email', isA<InvalidCredentialsException>()),
    ('user-disabled', isA<UserDisabledException>()),
    ('network-request-failed', _backend(CoreErrorKeys.noConnection)),
    ('too-many-requests', _backend(CoreErrorKeys.notAllowed)),
    ('user-token-expired', _backend(CoreErrorKeys.sessionExpired)),
    ('internal-error', _backend(CoreErrorKeys.generic)),
  ]) {
    test(
      'Given Firebase answers $code, When signing in, Then it is typed',
      () async {
        final auth = _auth();
        whenCalling(Invocation.method(#signInWithEmailAndPassword, null))
            .on(auth)
            .thenThrow(FirebaseAuthException(code: code));

        await expectLater(
          signIn(FirebaseAuthRepository(auth)),
          throwsA(matcher),
        );
      },
    );
  }

  test('Given sign-out fails, Then the error is typed', () async {
    final auth = _auth(signedIn: true);
    whenCalling(Invocation.method(#signOut, null))
        .on(auth)
        .thenThrow(FirebaseAuthException(code: 'internal-error'));

    await expectLater(
      FirebaseAuthRepository(auth).signOut(),
      throwsA(_backend(CoreErrorKeys.generic)),
    );
  });

  test('Given the app container, When read, Then the provider gives the '
      'Firebase repository', () {
    final container = createContainer(
      overrides: [firebaseAuthProvider.overrideWithValue(_auth())],
    );

    expect(
      container.read(authRepositoryProvider),
      isA<FirebaseAuthRepository>(),
    );
  });
}
```

**`test/src/core/bootstrap/bootstrap_test.dart`** (with the yes from intake): it runs the real `runMainApp`, which
now starts Firebase. Add `import 'package:firebase_core_platform_interface/test.dart';` and this class above `main`
(`setupFirebaseCoreMocks()` answers with its own options, so the real ones fail with `core/duplicate-app`):

```dart
/// A Firebase that starts with no app and takes the options it is given.
class _EchoingFirebase extends MockFirebaseApp {
  @override
  Future<CoreInitializeResponse> initializeApp(
    String appName,
    CoreFirebaseOptions initializeAppRequest,
  ) async => CoreInitializeResponse(
    name: appName,
    options: initializeAppRequest,
    pluginConstants: {},
  );

  @override
  Future<List<CoreInitializeResponse>> initializeCore() async => [];
}
```

and at the top of `main`:

```dart
  TestWidgetsFlutterBinding.ensureInitialized();
  TestFirebaseCoreHostApi.setUp(_EchoingFirebase());
```
