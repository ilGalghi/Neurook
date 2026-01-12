# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.0.5] - 2026-01-12

### Added
- **Audio Feedback**: Added sound effects for moves, captures, checks, and game over states.
- **Haptic Feedback**: Implemented vibration feedback for mobile devices (moves, captures, game events).
- **Settings**: Added a new "Sound & Feedback" section in the Settings page to toggle audio and haptic feedback independently.
- **Platform Detection**: Smart detection to automatically disable haptic feedback toggles on desktop environments.
- **Localization**: Added missing Italian and English translations for the new settings features.

## [0.0.4] - 2026-01-12

### Added
- **System Theme Support**: Added a "System" option in settings that automatically switches the app theme based on the device's color scheme (Light/Dark).
- **Theme Selector**: Replaced the simple light/dark toggle with a full selector for Light, Dark, and System modes.

### Changed
- **Settings UI**: Improved the language and theme selectors to display localized labels and icons directly within the trigger.

### Fixed
- **Theme Persistence**: Fixed a race condition where the saved theme preference was being overwritten by the default theme on app start.
