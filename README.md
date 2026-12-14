# swift-kotlin-wire

A zero-dependency, single-source **Swift ↔ Kotlin ↔ TypeScript wire-contract codegen** and **compile-time 7-language `L.swift` / Android `strings.xml` localization toolkit**.

Distilled from hard-won production lessons shipping native iOS (SwiftUI) + Android (Jetpack Compose) + Firebase Cloud Functions across 30,000+ users and 7 languages in **[321GoShoot](https://outsmartchad.com/writing/2026-12-14-architecture-for-thirty-thousand-players)**.

---

## Why This Exists

When native Swift and native Kotlin share one Firestore/JSON backend, the bugs that hurt most aren't algorithms — they are silent wire mismatches:

1. **Strict Swift `Codable`** throwing away an entire document because one array tag was unrecognized or an optional enum arrived as `""`.
2. **Kotlin `isX` booleans** silently serializing as `x` without `@get:PropertyName` / `@set:PropertyName`.
3. **Nullable Kotlin POJOs** writing explicit `null` keys that fail strict Firestore security rules.
4. **Firestore `Number` boxing** returning `Long` where Android cast `as? Int`.
5. **Enum casing & legacy slug drift** (`"GOLD"` vs `"gold"`, `"redBlade"` vs `"crimson_blade"`).
6. **`.strings` / `.xcstrings` drift** across 7 languages (`en`, `zh-HK`, `zh-TW`, `zh-CN`, `ja`, `th`, `fil`).

Read all seven war stories in [docs/PARITY-TRAPS.md](docs/PARITY-TRAPS.md).

---

## Two Zero-Dependency CLIs

### 1. `skwire` — Single-Source Wire Contract Codegen

```text
                  wire.config.json
                          │
            ┌─────────────┼─────────────┐
            ▼             ▼             ▼
   WireContract.swift  WireContract.kt  wire-contract.ts
                       + GeneratedWireParityTest.kt
```

```bash
# Generate Swift, Kotlin, JUnit parity tests, and TypeScript
node bin/skwire.mjs generate examples/arena-contract/wire.config.json

# Verify zero drift in CI (exits non-zero if any generated file changed)
node bin/skwire.mjs check examples/arena-contract/wire.config.json
```

### 2. `l10n` — Zero-`.xcstrings` Exhaustive-Switch `L.swift` + Android `strings.xml`

```text
                 l10n.catalog.json (7 locales)
                        │
          ┌─────────────┴─────────────┐
          ▼                           ▼
       L.swift               res/values*/strings.xml
 (exhaustive switch,         (positional %1$d, %2$s
  typed Swift params)         across all 7 locales)
```

```bash
# Generate compile-time L.swift + Android strings.xml for all 7 locales
node bin/l10n.mjs generate examples/arena-contract/l10n.catalog.json

# Verify 100% translation completeness, placeholder parity, and zero drift
node bin/l10n.mjs check examples/arena-contract/l10n.catalog.json
```

---

## Quick Verification

Requires only stock Node.js 18+ (and automatically runs `swiftc -typecheck` on the generated Swift output when `swiftc` is present):

```bash
npm test
```

---

## Related Open-Source Releases

- **[beypass-ble-sdk](https://github.com/outsmartchad/beypass-ble-sdk)** — Native Swift & Kotlin BLE SDK, RPM curve parser, and GATT protocol spec for the BeyBattle Pass (`BEYBLADE_TOOL01`).
- **[beyblade-x-open-dataset](https://github.com/outsmartchad/beyblade-x-open-dataset)** — Open, schema-validated Beyblade X (`BX / UX / CX`) parts & releases dataset.
- **Engineering deep-dive** — [Architecture for Thirty Thousand Players](https://outsmartchad.com/writing/2026-12-14-architecture-for-thirty-thousand-players).

## License

MIT — see [LICENSE](LICENSE).
