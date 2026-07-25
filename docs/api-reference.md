# API Reference - TabFlow Utilities

This document provides developer documentation and API reference details for TabFlow's core utility module: `storage-adapter.ts`.

---

## 1. Storage Adapter API (`storage-adapter.ts`)

### Overview
`storage-adapter.ts` provides a unified, asynchronous interface for storing and retrieving TabFlow workspace data (such as bookmarks, sessions, and themes) on top of the browser's native `localStorage`. All operations are asynchronous, ensuring non-blocking reads and writes.

### Methods

#### `get<T>(key: string): Promise<T | null>`
Reads and parses a value from storage.
- **Parameters**:
  - `key` (`string`): The unique storage key.
- **Returns**: `Promise<T | null>` - Resolves to the parsed value of type `T`, or `null` if the key is not found or parsing fails.
- **Error Conditions**: Catches JSON parsing errors on malformed local storage strings and returns `null` instead of throwing.

#### `set<T>(key: string, value: T): Promise<void>`
Serializes and writes a value to storage.
- **Parameters**:
  - `key` (`string`): The unique storage key.
  - `value` (`T`): The data payload to serialize and store.
- **Returns**: `Promise<void>`
- **Error Conditions**: Safe against quota-exceeded write limits (fails silently without throwing exceptions).

#### `getMultiple<T>(keys: string[]): Promise<Partial<T>>`
Fetches multiple storage items in a single non-blocking operation.
- **Parameters**:
  - `keys` (`string[]`): An array of storage keys.
- **Returns**: `Promise<Partial<T>>` - A partial record containing the key-value pairs that were successfully resolved.

#### `setMultiple(items: Record<string, unknown>): Promise<void>`
Writes multiple items to storage concurrently.
- **Parameters**:
  - `items` (`Record<string, unknown>`): A key-value dictionary of objects to store.
- **Returns**: `Promise<void>`

### Usage Examples

#### Common Case: Reading & Writing User Theme
```typescript
import storageAdapter from '@/lib/storage-adapter';

// Store dark mode setting
await storageAdapter.set('tf_dark_mode', 'true');

// Read back setting
const isDark = await storageAdapter.get<string>('tf_dark_mode');
console.log(isDark === 'true'); // Output: true
```

#### Edge Case: Handling Corrupted LocalStorage Strings
If a key contains a malformed JSON string (e.g. `{invalid: json`), the adapter returns `null` instead of raising a syntax error.
```typescript
// Directly tamper with localStorage
localStorage.setItem('tf_bookmarks', '{"invalid_json:');

// Reading it safely resolves to null
const bookmarks = await storageAdapter.get<any[]>('tf_bookmarks');
console.log(bookmarks); // Output: null
```

### Performance & Thread-Safety Notes
- **LocalStorage Performance**: Standard `localStorage` is synchronous under the hood, but this adapter wraps it in an async interface to match chrome storage APIs. Frequent reads/writes on large datasets (>2MB) may block the main browser thread slightly due to serialization/deserialization limits.
- **Concurrency**: Because operations are asynchronous, multiple calls to `set` on the same key in rapid succession may lead to race conditions where the final storage state is non-deterministic.
