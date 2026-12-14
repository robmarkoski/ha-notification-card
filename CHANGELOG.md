# Changelog

## v2.3.0

### Added
- Added `keep_on_change` as a card setting with a per-watcher override in YAML and the visual editor. The default retains alerts after recovery.
- Component tests using real Lit elements in jsdom. Build and release workflows now run the tests and check the committed bundle.

### Fixed
- Independent rules on a single entity, sustained threshold crossings, long delays, missing entities, reconfiguration and reconnection.
- Deduplication of shared events, expiry acknowledgements, muted state, storage recovery and trimming of refreshed groups.
- Keyboard activation of the separate details and dismiss buttons, cancelled gestures and unwanted changes to dashboard wrappers.

### Changed
- `any` only fires on a live transition. Grouping is per watcher.
- Batched storage writes and broadcasts. Web Locks serialise writes where supported.
- Dismissal removes the saved message and previous state. Rule acknowledgements and mutes remain in browser storage.
- Removed arbitrary live attributes from the details view. The editor commits storage settings on change and validates numeric limits.
- Updated development dependencies. CI uses Node 24.

## v2.2.0

### Added
- Multi-tab / multi-card sync: cards sharing a `card_id` (including the same
  dashboard open in two browser tabs) stay in sync — dismiss, mute, or clear in
  one and the others update live, instead of one silently overwriting another.
- Desktop and keyboard access to notification details and mute controls (click,
  or focus + Enter/Space); previously touch-only. Rows are keyboard-focusable
  with an `aria-live` region for screen readers.
- Unmute control and mute status in the detail view; per-entity "Enabled"
  toggle in the visual editor.
- Unit test suite.

### Fixed
- `for:` duration now completes reliably for above/below/unavailable triggers
  (previously cancelled by in-band fluctuations).
- Muted entities, and dismissed-but-still-triggered entities, no longer
  re-notify on reload; reload-suppression is keyed to Home Assistant's
  `last_changed`, so a genuine later state change still notifies.
- Swipe-to-dismiss no longer leaves styling on adjacent notifications.
- Editor selects no longer display or save the wrong trigger/severity/sort.
- Per-entity `expiry_minutes: 0` now inherits the global setting.
- Unbounded dismissed-notification storage growth; stale `for:` timers after
  reconfiguration; long-press firing during vertical scroll.

### Changed
- The card only re-renders when a configured entity changes, rather than on
  every Home Assistant state change.

## v2.1.0

### Added
- `for:` trigger modifier — require an entity to remain in the triggered state
  for a configured duration before notifying.
- Initial-load awareness for `for:` durations using Home Assistant's
  `last_changed`.

## v2.0.0

### Changed
- **Breaking:** the custom element was renamed from `ha-notification-card` to
  `notification-card`. Update dashboard YAML to `type: custom:notification-card`.
- Added an initial-state check so entities already in a triggered state on load
  are surfaced.
