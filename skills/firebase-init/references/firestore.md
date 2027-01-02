# firebase-init: Firestore (only when chosen)

Read after `references/auth.md`. Replace `<package>` with the `name` in `pubspec.yaml`.

## 1. Error mapping

**`lib/src/core/firebase/firestore_error_mapping.dart`**

```dart
import 'package:<package>/src/core/errors/app_exception.dart' show AppException;
import 'package:<package>/src/core/errors/core_error_keys.dart'
    show CoreErrorKeys;
import 'package:<package>/src/core/firebase/backend_exception.dart'
    show BackendException;
import 'package:firebase_core/firebase_core.dart' show FirebaseException;

/// Builds the exception of a feature for one Firestore failure.
typedef FirestoreFailure = AppException Function(
  FirebaseException error,
  StackTrace stackTrace,
);

/// Turns what Firestore throws into typed exceptions. Anything else, an
/// [AppException] raised by the operation included, passes through.
mixin FirestoreErrorMapping {
  Future<T> guardFirestore<T>(
    Future<T> Function() operation, {
    FirestoreFailure? onNotFound,
    FirestoreFailure? onPermissionDenied,
    FirestoreFailure? onUnknown,
  }) async {
    try {
      return await operation();
    } on FirebaseException catch (error, stackTrace) {
      Error.throwWithStackTrace(
        _toException(
          error,
          stackTrace,
          onNotFound,
          onPermissionDenied,
          onUnknown,
        ),
        stackTrace,
      );
    }
  }

  Stream<T> guardFirestoreStream<T>(
    Stream<T> source, {
    FirestoreFailure? onNotFound,
    FirestoreFailure? onPermissionDenied,
    FirestoreFailure? onUnknown,
  }) => source.handleError(
    (Object error, StackTrace stackTrace) => Error.throwWithStackTrace(
      _toException(
        error as FirebaseException,
        stackTrace,
        onNotFound,
        onPermissionDenied,
        onUnknown,
      ),
      stackTrace,
    ),
    test: (error) => error is FirebaseException,
  );

  AppException _toException(
    FirebaseException error,
    StackTrace stackTrace,
    FirestoreFailure? onNotFound,
    FirestoreFailure? onPermissionDenied,
    FirestoreFailure? onUnknown,
  ) {
    final (custom, key) = switch (error.code) {
      'not-found' => (onNotFound, CoreErrorKeys.notFound),
      'permission-denied' => (onPermissionDenied, CoreErrorKeys.notAllowed),
      'unauthenticated' => (null, CoreErrorKeys.sessionExpired),
      'unavailable' => (null, CoreErrorKeys.noConnection),
      _ => (onUnknown, CoreErrorKeys.generic),
    };
    return custom?.call(error, stackTrace) ??
        BackendException(
          key,
          'Firestore failed: ${error.code}',
          cause: error,
          stackTrace: stackTrace,
        );
  }
}
```

**`test/src/core/firebase/firestore_error_mapping_test.dart`**

```dart
@Timeout(Duration(seconds: 5))
library;

import 'package:<package>/src/core/errors/core_error_keys.dart';
import 'package:<package>/src/core/errors/error_key.dart';
import 'package:<package>/src/core/firebase/backend_exception.dart';
import 'package:<package>/src/core/firebase/firestore_error_mapping.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter_test/flutter_test.dart';

class _Repository with FirestoreErrorMapping {}

FirebaseException _firestore(String code) =>
    FirebaseException(plugin: 'cloud_firestore', code: code);

Matcher _backend(ErrorKey key) =>
    isA<BackendException>().having((e) => e.errorKey, 'errorKey', key);

void main() {
  final repository = _Repository();

  for (final (code, key) in [
    ('not-found', CoreErrorKeys.notFound),
    ('permission-denied', CoreErrorKeys.notAllowed),
    ('unauthenticated', CoreErrorKeys.sessionExpired),
    ('unavailable', CoreErrorKeys.noConnection),
    ('aborted', CoreErrorKeys.generic),
  ]) {
    test('Given $code from a future or a stream, Then it is typed', () async {
      await expectLater(
        repository.guardFirestore<void>(() async => throw _firestore(code)),
        throwsA(_backend(key)),
      );
      await expectLater(
        repository.guardFirestoreStream(Stream<int>.error(_firestore(code))),
        emitsError(_backend(key)),
      );
    });
  }

  test('Given a mapping of the feature, Then it wins', () async {
    const custom = BackendException(CoreErrorKeys.generic, 'custom');

    await expectLater(
      repository.guardFirestore<void>(
        () async => throw _firestore('not-found'),
        onNotFound: (_, _) => custom,
      ),
      throwsA(same(custom)),
    );
  });

  test('Given another error, Then it passes through', () async {
    await expectLater(
      repository.guardFirestore<void>(() async => throw StateError('bug')),
      throwsStateError,
    );
    await expectLater(
      repository.guardFirestoreStream(Stream<int>.error(StateError('bug'))),
      emitsError(isStateError),
    );
  });
}
```

## 2. Items example

Only when `lib/src/features/items/` exists. Write the repository and its test. **Wire it only on the yes from
intake**: `itemsRepositoryProvider` is not a seam in the contract.

**`lib/src/features/items/data/repositories/firestore_items_repository.dart`**

```dart
import 'package:<package>/src/core/firebase/firestore_error_mapping.dart'
    show FirestoreErrorMapping;
import 'package:<package>/src/features/items/data/models/item_model.dart'
    show ItemModel;
import 'package:<package>/src/features/items/domain/entities/item.dart'
    show Item;
import 'package:<package>/src/features/items/domain/exceptions/items_exception.dart'
    show ItemNotFoundException;
import 'package:<package>/src/features/items/domain/repositories/items_repository.dart'
    show ItemsRepository;
import 'package:cloud_firestore/cloud_firestore.dart';

/// Items in the `items` collection, oldest first.
class FirestoreItemsRepository
    with FirestoreErrorMapping
    implements ItemsRepository {
  const FirestoreItemsRepository(this._firestore);

  final FirebaseFirestore _firestore;

  CollectionReference<Map<String, dynamic>> get _items =>
      _firestore.collection('items');

  @override
  Stream<List<Item>> watchItems() => guardFirestoreStream(
    _items
        .orderBy('createdAt')
        .snapshots()
        .map(
          (snapshot) => [
            for (final document in snapshot.docs)
              _toItem(document.id, document.data()),
          ],
        ),
  );

  @override
  Future<Item> fetchItem(String id) => guardFirestore(
    () async {
      final data = (await _items.doc(id).get()).data();
      if (data == null) throw ItemNotFoundException(id);
      return _toItem(id, data);
    },
    onNotFound: (error, stackTrace) =>
        ItemNotFoundException(id, cause: error, stackTrace: stackTrace),
  );

  @override
  Future<void> addItem({required String title}) => guardFirestore(
    () =>
        _items.add({'title': title, 'createdAt': FieldValue.serverTimestamp()}),
  );

  @override
  Future<void> deleteItem(String id) => guardFirestore(() async {
    final document = _items.doc(id);
    if (!(await document.get()).exists) throw ItemNotFoundException(id);
    await document.delete();
  });

  Item _toItem(String id, Map<String, dynamic> data) =>
      ItemModel.fromMap({...data, 'id': id}).toEntity();
}
```

**`test/src/features/items/data/repositories/firestore_items_repository_test.dart`**

```dart
@Timeout(Duration(seconds: 5))
library;

import 'package:<package>/src/features/items/data/repositories/firestore_items_repository.dart';
import 'package:<package>/src/features/items/domain/entities/item.dart';
import 'package:<package>/src/features/items/domain/exceptions/items_exception.dart';
import 'package:fake_cloud_firestore/fake_cloud_firestore.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  late FirestoreItemsRepository repository;

  setUp(() => repository = FirestoreItemsRepository(FakeFirebaseFirestore()));

  Future<List<Item>> items() => repository.watchItems().first;

  test(
    'Given an added item, When watched and fetched, Then it is there',
    () async {
      await repository.addItem(title: 'Milk');

      final added = (await items()).single;
      expect(added.title, 'Milk');
      expect(await repository.fetchItem(added.id), added);
    },
  );

  test('Given a deleted item, Then it is gone', () async {
    await repository.addItem(title: 'Milk');
    await repository.deleteItem((await items()).single.id);

    expect(await items(), isEmpty);
  });

  test(
    'Given an unknown id, When fetched or deleted, Then it throws',
    () async {
      await expectLater(
        repository.fetchItem('nope'),
        throwsA(isA<ItemNotFoundException>()),
      );
      await expectLater(
        repository.deleteItem('nope'),
        throwsA(isA<ItemNotFoundException>()),
      );
    },
  );
}
```

When wiring it, in `data/repositories/in_memory_items_repository.dart` change only the body of `itemsRepository` and
its imports, and rebuild:

```dart
/// The repository the app uses. Returns the abstract type: this body is the
/// one place that names the implementation.
@Riverpod(keepAlive: true)
ItemsRepository itemsRepository(Ref ref) =>
    FirestoreItemsRepository(ref.watch(firebaseFirestoreProvider));
```

The starter's `in_memory_items_repository_test.dart` asserts that the provider gives the in-memory repository. Make
that one test expect the new class, with the fake:

```dart
  test('Given the app container, When read, Then the provider gives the '
      'Firestore repository', () {
    final container = createContainer(
      overrides: [
        firebaseFirestoreProvider.overrideWithValue(FakeFirebaseFirestore()),
      ],
    );

    expect(
      container.read(itemsRepositoryProvider),
      isA<FirestoreItemsRepository>(),
    );
  });
```
