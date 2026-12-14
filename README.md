# Notification Card for Home Assistant

See which sensors need attention, group repeated alerts and dismiss them from your dashboard. Each rule watches an entity directly. No automation or helper is required.

![Notification Card showing a greenhouse warning, two rain events and a completed laundry cycle](docs/images/demo.png)

*Preview rendered with fictional sensor data and Material Design Icons from [Pictogrammers](https://pictogrammers.com/library/mdi/).*

**Upgrading to v2.3?** The default `any` trigger now waits for a change. Use a specific trigger to show a condition that is already active when the dashboard opens. [Read the upgrade notes](#upgrading).

## Installation

### HACS

1. Open **HACS** and search for **Notification Card**. Check that the repository is `robmarkoski/ha-notification-card`.
2. If it is missing, open the HACS menu, select **Custom repositories**, enter `https://github.com/robmarkoski/ha-notification-card`, choose **Dashboard** and add the repository.
3. Download the card. Refresh your browser and open **Edit dashboard → Add card → Notification Card**.

### Manual installation

1. Download [ha-notification-card.js](https://github.com/robmarkoski/ha-notification-card/releases/latest/download/ha-notification-card.js) from the latest release.
2. Copy the file to `/config/www/ha-notification-card.js` on your Home Assistant server.
3. Add `/local/ha-notification-card.js` as a **JavaScript module** in dashboard resources. Refresh the dashboard.

Keep only one resource for the card. Remove a previous manual entry when switching to HACS.

## Quick start

Use the visual editor or paste this example into a manual card and replace the entity ID with one from **Developer Tools → States**.

```yaml
type: custom:notification-card
title: Greenhouse
card_id: greenhouse
entities:
  - entity: sensor.greenhouse_temperature
    trigger: above
    threshold: 30
    for: "5m"
    severity: warning
    message: "Greenhouse temperature reached {state} °C"
    keep_on_change: false
  - entity: sensor.greenhouse_temperature
    trigger: above
    threshold: 40
    severity: critical
    message: "Check ventilation at {state} °C"
```

At 41 °C the critical alert appears immediately. If the reading stays above 30 °C for five minutes, the warning appears too. At 30 °C or below, the warning clears. The critical alert stays until dismissed. Each rule has a separate timer, dismissal and repeat count.

- Click or tap a row, press **Enter** or **Space** on it, or long-press on touchscreens to see the previous, triggering and current states.
- Open details to mute the entity for one hour or one day, or to unmute it. A mute applies to all rules for that entity in the feed.
- Swipe either way or use the **×** button to dismiss one alert. **Clear all** dismisses all alerts in the feed, including collapsed rows.

## Configuration Reference

### Card Options

| Option | Type | Default | Description |
|---|---|---|---|
| `title` | string | `Notifications` | Card title displayed in the header |
| `card_id` | string | `default` | Storage isolation key. Use different IDs for multiple independent cards on the same or different dashboards |
| `visible_count` | number | `4` | Number of notifications visible before the "Show more" button appears |
| `expiry_minutes` | number | `0` | Global auto-expiry in minutes. `0` = notifications persist until manually dismissed |
| `sort_by` | string | `newest` | Sort order: `newest`, `oldest`, or `severity` |
| `keep_on_change` | boolean | `true` | Keep alerts when the condition ends. Set to `false` to clear them on recovery. Ignored for `any` |
| `group_repeated` | boolean | `true` | When the same watcher triggers again, update the existing notification and increment the counter instead of creating a new one |
| `hide_when_empty` | boolean | `false` | Completely hide the card (collapse the space it occupies) when there are no active notifications |
| `show_header` | boolean | `true` | Show the card header with title, badge, and clear-all button |
| `show_badge` | boolean | `true` | Show the notification count badge next to the title |
| `show_clear_all` | boolean | `true` | Show the "Clear all" button in the header |
| `show_timestamp` | boolean | `true` | Show relative timestamps (e.g., "5m ago", "2h ago") on each notification |
| `show_empty` | boolean | `true` | Show an empty-state message when no notifications are active. Ignored when `hide_when_empty` is `true` |
| `empty_text` | string | `No notifications` | Text displayed in the empty state |
| `vibrate` | boolean | `false` | Trigger a short vibration on mobile devices when a new notification arrives |
| `max_stored` | number | `100` | Maximum saved alerts per feed. The card drops the oldest first |

### Entity Options

Each entry in the `entities` list configures a watcher for one entity. You can add several watchers for the same entity.

| Option | Type | Default | Description |
|---|---|---|---|
| `entity` | string | **required** | Entity ID to watch (e.g., `binary_sensor.front_door`) |
| `trigger` | string | `any` | When to fire. See [Trigger types](#trigger-types) |
| `state` | string | — | Target state value. Only used with `trigger: state` |
| `threshold` | number | — | Numeric threshold. Only used with `trigger: above` or `trigger: below` |
| `for` | string/number | — | Duration the entity must remain in the triggered state before a notification is created. Accepts `HH:MM:SS`, `MM:SS`, shorthand (`30s`, `10m`, `2h`, `1d`, `1w`), or a plain number (seconds). Omit or `0` for instant triggering. Not used with `trigger: any` |
| `severity` | string | `info` | Notification severity: `info`, `success`, `warning`, `error`, or `critical` |
| `message` | string | `{name}: {state}` | Message template. See [Message Variables](#message-variables) |
| `icon` | string | *(auto)* | Override the notification icon (e.g., `mdi:fire`). Defaults to the entity's icon or a severity-appropriate icon |
| `name` | string | *(friendly name)* | Override the entity's friendly name in message templates |
| `expiry_minutes` | number | *(global)* | Per-entity auto-expiry in minutes. A positive value overrides the card-level `expiry_minutes`. `0` or blank inherits the global setting |
| `keep_on_change` | boolean | *(global)* | Override the card's recovery behaviour for this watcher. Omit to inherit |
| `enabled` | boolean | `true` | Set to `false` to temporarily disable this watcher without removing it |

### Trigger Types

| Trigger | Fires when… |
|---|---|
| `any` | The entity state changes to anything different from its previous state |
| `state` | The entity state matches the configured `state` value |
| `on` | The entity state changes to `on` (e.g., a door opens, motion detected) |
| `off` | The entity state changes to `off` |
| `above` | A numeric entity state crosses **above** the configured `threshold` (only fires on the crossing, not while it stays above) |
| `below` | A numeric entity state crosses **below** the configured `threshold` |
| `unavailable` | The entity state becomes `unavailable` or `unknown` |

### Message variables

Use `{name}` for the display name, `{entity}` for the entity ID, `{state}` for the triggering value and `{previous}` for the last value observed before the change. The previous value is `unknown` on initial load. These are literal substitutions. Home Assistant Jinja templates do not run here.

### Timing and recovery

The card evaluates rules while the dashboard is open. It cannot reconstruct changes missed while the browser was closed or suspended. Use a Home Assistant automation for alerts that must run in the background.

- On load, a specific trigger checks the current state and estimates elapsed time from `last_changed`. A threshold may have been crossed before the most recent reading.
- Once a threshold crossing is observed, later readings on the same side leave the timer running. Recovery cancels the timer. Dismissed threshold alerts stay suppressed until the card observes recovery.
- Quote `"on"`, `"off"` and duration strings in YAML. For example, `for: "10m"` and `for: 600` both wait ten minutes. A missing or zero delay fires immediately.
- Expiry runs about every 30 seconds while the browser is active. Each alert keeps the expiry setting it had when created.

## Storage and privacy

The card stores alerts in the browser's local storage for the current Home Assistant origin. Messages, entity IDs, states and timestamps can be sensitive. **People using the same browser profile can see the same feed, even if they sign in with different Home Assistant accounts.** Use separate browser profiles on shared devices. A distinct `card_id` separates feeds but provides no access control.

Tabs with the same `card_id` share changes through BroadcastChannel where available. Web Locks serialise simultaneous updates in supported secure contexts. Concurrent edits can conflict without locks. Blocked or full storage can leave changes in memory only. Other browsers and devices have separate feeds.

Dismissal removes the stored row. The card keeps acknowledgement data such as the rule, state and change time to prevent repeats. Mutes and acknowledgements can outlive the dashboard configuration. **Clear all** does not erase those records.

To remove a feed completely, close other dashboard tabs, leave the view containing the card and open the browser's developer tools. Under local storage for your Home Assistant origin, remove only `ha-notification-card-<card_id>` and its `-acked`, `-muted` and `-dismissed` keys. The default ID is `default`. Active conditions can appear again when the card loads.

## Upgrading

- **From v2.x** keep `type: custom:notification-card` and your current `card_id`. Review rules using `any` or omitting `trigger`. These now require a live change and ignore both `for` and `keep_on_change`.
- **From v1.x** change `custom:ha-notification-card` to `custom:notification-card`.
- Save your YAML before updating. Older alerts are matched to a rule when possible. Dismiss ambiguous rows manually. Details no longer display arbitrary entity attributes.
- Update through HACS or replace the manual module. Hard-refresh each client. The browser console should show `NOTIFICATION-CARD v2.3.0`.

If Home Assistant reports that the custom element is missing, check that exactly one resource loads successfully and that your card uses `custom:notification-card`. If the card looks empty, check entity IDs, trigger values, delays and mutes. Temporarily disable `hide_when_empty` to display the empty state.

## Development

Use Node.js 24 and the committed lockfile. Run the following from the repository root.

```sh
npm ci
npm run build
npm test
git diff --exit-code -- dist/ha-notification-card.js
```

Use `npm run dev` for watch mode. The card and editor live in `src/ha-notification-card.js`, rule helpers in `src/helpers.js` and browser persistence in `src/store.js`. Include the rebuilt bundle with source changes. Use fictional entities and screenshots in contributions.

[Changelog](CHANGELOG.md) · [MIT license](LICENSE) · The distribution includes Lit under its BSD 3-Clause license.
