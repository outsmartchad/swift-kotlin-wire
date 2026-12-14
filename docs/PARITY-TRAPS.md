# Seven Production Swift ↔ Kotlin ↔ Firestore Wire Traps

Every design decision in `swift-kotlin-wire` exists because a real production bug hit a live iOS + Android fleet sharing one Firebase backend. Here are the seven failure modes this toolkit eliminates by construction.

---

## 1. Strict iOS `Codable` Silently Dropping Entire Collections

When a server or catalog script adds a new tag (`"REPRINT"`, `"EVE"`) or writes an empty string `""` into an optional enum field, Swift's synthesized `Decodable` throws on the *entire document*. If your loader uses `documents.compactMap { try? $0.data(as: Model.self) }`, **hundreds of valid documents vanish silently** — we watched 824 of 1,124 parts disappear from iOS in one deploy while Android rendered all of them.

**Generated fix:** `skwire` generates lenient `init(from decoder:)` decoders that decode enum arrays through `[String]` + `compactMap` and treat `""` / unknown values via explicit `fromWire(_:)` fallbacks.

## 2. Kotlin JavaBean `isX` Boolean Property Mangling

Firestore's Android SDK uses JavaBean introspection (`getFoo()` / `setFoo()`). A Kotlin `var isVerified: Boolean` compiles to getter `isVerified()` → Firestore strips the `is` prefix and reads/writes **`verified`** instead of **`isVerified`**! iOS writes `isVerified: true`; Android reads `false` forever.

**Generated fix:** `skwire` automatically annotates every `is[A-Z]*` boolean in Kotlin with `@get:PropertyName("isX")` and `@set:PropertyName("isX")`.

## 3. Nullable POJO Serialization Breaking Firestore Rules

Serializing a Kotlin `data class` directly via `doc.set(model)` emits explicit `null` for every unset optional field (`winnerUID: null`). If your `firestore.rules` checks `!("winnerUID" in request.resource.data)` or `request.resource.data.winnerUID is string`, the write is rejected with `PERMISSION_DENIED` on Android while Swift's `Codable` (which omits `nil` keys by default) succeeds.

**Generated fix:** Both Swift (`toWireMap()`) and Kotlin (`toCreateMap()`) generate explicit **null-stripped write maps**.

## 4. Firestore `Number` Boxing (`Int` vs `Long`)

Firestore returns integer fields on Android as `java.lang.Long` even when written as `Int`. Casting `map["maxPlayers"] as? Int` silently evaluates to `null` and resets values to `0`.

**Generated fix:** Generated Kotlin `fromMap()` always decodes numeric fields via `(map["k"] as? Number)?.toInt()`.

## 5. Uppercase vs. Lowercase Enum Wire Drift

Kotlin developers naturally write `AwardTier.GOLD.name` (`"GOLD"`); Swift developers naturally write `AwardTier.gold.rawValue` (`"gold"`). One platform stops matching the other's documents, or Cloud Functions switches never trigger.

**Generated fix:** Both platforms compile from one `wire.config.json` and emit a generated `GeneratedWireParityTest.kt` asserting every enum's canonical wire string and `fromWire()` roundtrip.

## 6. Legacy Slug Aliases After Renames

Historical documents already written to production never rewrite themselves overnight. Renaming `"redBlade"` → `"crimson_blade"` orphans older accounts unless every client decodes both.

**Generated fix:** First-class `"aliases": [...]` on enum cases compile into identical alias tables across Swift, Kotlin, and TypeScript.

## 7. `.strings` / `.xcstrings` Runtime Drift Across 7 Languages

Shipping English, Cantonese (`zh-HK`), Traditional Chinese (`zh-TW`), Simplified Chinese (`zh-CN`), Japanese (`ja`), Thai (`th`), and Filipino (`fil`) in `.xcstrings` lets typos, missing placeholders, and accidental fallback to English slip through Xcode builds undetected.

**Generated fix:** `l10n` compiles a single validated JSON catalog into an **exhaustive-switch `L.swift`** (zero `.strings`/`.xcstrings` files, typed Swift parameters) and matching positional-format Android `res/values*/strings.xml` (`%1$d`, `%2$s`). Adding a language or dropping a placeholder fails CI before a single line merges.
