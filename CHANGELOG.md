# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] - 2027-01-01

### Added

- Range increments for ranged weapons: attack rolls with the Ranged combat ability are modified by range band based on distance to the target (#41)
- Might toggle in the damage roll dialog; creatures exclude Might from damage rolls by default (#54)

### Changed

- Creature Might is no longer subject to the standard quality cap (#54)

### Fixed

- Dragging items between a party sheet and its members moves the item instead of copying it (#37)

## [1.0.0] - 2026-12-18

### Changed

- **Breaking**: Requires FoundryVTT v14 (verified 14.371); v13 users should remain on 0.2.0 (#53)

### Added

- Active Effect change phases, with a phase toggle on rules (#53)
- Dice formula field for weapon damage, armor protection, and action formulas (#36)
- Single-value fields can be displayed as token bars (#52)

### Fixed

- Active Effect impact display (#53)
- Protection calculations
- v14 deprecation warnings

## [0.2.0] - 2026-07-17

### Added

- NPC type subtitle in the actor directory (#11)
- Retainer level field (#17)

### Changed

- Combat start now opens the advantage prompt (#49)

## [0.1.2] - 2026-04-21

### Fixed

- Added AE for Hard to Kill boon (#50)
- Fixed sidebar portrait styling (really only an issue with a broken image path)

## [0.1.1] - 2026-03-15

### Fixed

- Fixed actor directory failing to load on a new install (#47)

## [0.1.0] - 2026-03-15

Initial public release

[1.1.0]: https://github.com/HonorIntrigue/honor-and-intrigue/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/HonorIntrigue/honor-and-intrigue/compare/v0.2.0...v1.0.0
[0.2.0]: https://github.com/HonorIntrigue/honor-and-intrigue/compare/v0.1.2...v0.2.0
[0.1.2]: https://github.com/HonorIntrigue/honor-and-intrigue/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/HonorIntrigue/honor-and-intrigue/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/HonorIntrigue/honor-and-intrigue/releases/tag/v0.1.0
