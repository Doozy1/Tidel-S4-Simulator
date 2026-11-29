# Menu data contract — v1 (backwards compatible)

The existing `tidel_menu_data.json` is valid without changes. Use it as the canonical file; the spreadsheet remains a human-readable documentation aid. Keep the original `screens` array, `photo_index`, `gaps`, and evidence metadata. No new required fields beyond the basic screen and entry structure. Unknown extra metadata is preserved in the file and ignored by the renderer.

## Screen

| Field | Meaning |
|---|---|
| `id` | Unique stable screen ID. Never reuse it for a different screen. |
| `title` | Exact header text. |
| `parent` | Parent screen ID, or empty string for root. Used for hierarchy and fallback back behavior. |
| `screen_type` | Existing `Menu`, `Settings`, `Permissions`; controls default layout. Other values use menu layout. |
| `entries` | Ordered array of on-screen buttons. |
| `section`, `photos`, `confidence`, `note`, `path` | Existing documentation/evidence fields. Optional for rendering. |
| `scope` (optional) | Shared transaction group string for draft edits across multiple screens. Without it, contiguous Settings/Permissions ancestors form a group. |
| `layout` (optional) | Object: `columns` (1–8), `control_columns` (1–8), `button_height` (2–35, in percent of touchscreen width). |

At top level, optional `start_screen` sets the initial screen ID. Otherwise the first screen without a parent is used. A screen's ID never depends on its title.

## Entry

| Field | Meaning |
|---|---|
| `label` | Exact observed button text, including current displayed value. |
| `type` | Existing `Opens screen`, `Unmapped choice`, `Setting`, `Permission`, `Navigation`, `Action`. Navigation/Action default to bottom controls; others to body. |
| `destination` | Existing destination screen ID; empty string if unknown. A defined destination works for any entry type. |
| `note`, `confidence` | Evidence/provenance. |
| `id` (optional, recommended for editable entries) | Globally unique stable entry ID, used in session edit exports. If omitted, screen ID + one-based array position is used. Assign an ID once and keep it even when labels or order change. |
| `visible`, `disabled` (optional) | Boolean; defaults visible and enabled. |
| `placement` (optional) | `area`: `body` or `controls`; `row`, `column`, `span`: positive integers, 1-based. Use with screen `layout` to document actual button positions. |
| `editor` (optional) | A documented value editor, described below. |
| `action` (optional) | Explicit generic simulator action, described below. |

Do not specify an `editor` together with an `action` or nonempty `destination`. An actual separate menu or input screen can be recorded as another screen and referenced with `destination`. Keep any uncertain transition blank and record the uncertainty in `note` rather than guessing.

## Setting choices

A setting's observed text stays in `label`. `editor.value` is the captured value, not necessarily a factory default. Add only verified options and exact display strings. This is a **synthetic example**, not a documented Tidel option:

```json
{
  "id": "example-display-mode",
  "label": "Example mode: Standard",
  "type": "Setting",
  "destination": "",
  "confidence": "Synthetic example",
  "editor": {
    "kind": "choice",
    "title": "Select example mode",
    "value": "standard",
    "options": [
      {"value": "standard", "label": "Standard", "display_label": "Example mode: Standard"},
      {"value": "compact", "label": "Compact", "display_label": "Example mode: Compact"}
    ]
  }
}
```

`choice` supports any number of distinct string, number, or boolean values. Use two boolean choices to model an actual on/off selector. `display_label` is the exact text shown on the original setting after selection. If absent, the renderer uses `display_template` if present, otherwise the option's label. `display_template` supports `{value}` and `{label}`. When restored to the original value, the exact original entry label is used. Unknown options should be omitted entirely (no editor) until documented.

### Numeric editor

```json
{"kind":"number","title":"Example quantity","value":3,"min":1,"max":10,"step":1,"keypad":true,"display_template":"Example quantity: {value}"}
```

Numeric `min`, `max`, and `step` are optional. `keypad: true` adds a generic keypad. Omit unknown limits rather than inventing them. `text` editor supports `value` (string), `min_length`, `max_length` and `display_template`. Both support `input_label`. All editors support optional `title`, `description`, `apply_label`, `cancel_label`. Editors render as generic dialogs, not verified reproductions of actual Tidel editor layouts. All editors stage local simulation values; no real settings are changed.

## Explicit actions

```json
{"label":"Save","type":"Action","destination":"","action":{"kind":"commit","destination":"EXAMPLE-MENU"}}
```

Supported `action.kind` values:
- `navigate`: go to `action.destination` (or entry destination).
- `commit`: save drafts for the current scope; optional destination. `all: true` commits all drafts.
- `discard`: discard drafts for the current scope; optional destination. `all: true` discards all drafts.
- `back`: go to specified destination or parent.
- `notice`: show `message` (no navigation or operation).
- `noop`: retain button but do nothing, e.g. a deliberately inactive control.

Commit/discard may set `message`. These actions are only simulator behavior. There is no arbitrary code execution, external request, or hardware operation in the data. Undefined action + valid `destination` navigates directly; no-destination legacy controls have the fallback behavior described in README. To make results fully explicit when documented, add action objects.

## Updating the dataset

1. Add or update screens in `screens`, retaining stable IDs and original evidence.
2. Link entries with `destination`; add exact setting options via `editor`, or a documented new screen.
3. Add layout/placement fields when actual placement is known.
4. Keep `photo_index`, `gaps`, and `path` consistent with the documentation. The renderer uses the supplied `path` when present; it derives it from parent links otherwise.
5. Replace the one JSON file, reload, and inspect the affected branches. Invalid duplicate IDs, broken screen references, parent cycles, and malformed editors are rejected. Missing destinations are accepted as documentation gaps.

Schema is intentionally additive. `menu.schema.json` is for external JSON Schema validation; runtime also checks cross-references, uniqueness, editor constraints and parent cycles that JSON Schema alone does not enforce. Avoid placing any real credentials or identifying data into a public repository. Redact device-specific details before public publication if necessary.

## v0.3 — variable templates and separate configuration

The menu source uses `MAIN`, `USER-1`, `USER-2`. A title can be a template such as `{username} ({account_type}) 1`. IDs, parents and destinations remain literal and must not contain dynamic placeholders. Existing entry IDs are persistent keys, not labels or positions to be regenerated on future revisions.

The optional top-level `session` object contains `login_screen` (documented post-login destination) and `observed_account_type` (evidence context). The optional `session` field on a `navigate` action may be `login` (activate the demo user selected in configuration before navigating) or `logout` (clear active demo user). These are simulator semantics, not an assertion about actual authentication. Going to the start screen also logs out.

### `predefined_users.json`

```
{"schema_version":1,"account_types":["Clerk","Manager","Courier","Executive"],"users":[{"id":"demo-root","username":"root","account_type":"Executive"}],"selected_user_id":"demo-root"}
```

User IDs are stable and unique; usernames are unique case-insensitively. These are demo records, not safe credentials. Account type is separate from username. Other account types have not been mapped yet.

### `simulator_state.json`

```
{"schema_version":1,"users":null,"selected_user_id":"demo-root","variables":{},"saved_settings":{}}
```

`users: null` seeds from presets. Exported state includes the actual users array and `account_types`. `variables` holds custom scalar configuration values. `saved_settings` maps stable entry IDs to committed editor values. Draft edits are separate and are not written to the state export. Unknown variables remain as literal placeholders. Reserved names: username, account_type, value, label, and JS prototype keys. User/session placeholders are resolved only when rendered; the menu JSON never changes. Browser localStorage is the live storage; export/import provides a portable JSON snapshot. To replace default state on a static site, manually replace the JSON file, then reset/import as needed. Never store real PINs or private device configuration in a public repository.

## v0.4 — predefined template values and cyclic menus

`predefined_values.json` is a fourth independent file. It has this shape:

```json
{"schema_version":1,"variables":{"software_version":"6.58","printer_model":"KFI Naut324C"}}
```

Add a variable with a valid identifier (letters, digits, underscores; starts with a letter or underscore) and a string, finite number, or boolean value. Templates such as `{software_version}` are replaced at display time. Reserved names remain as in v0.3. Priority: authenticated/selected identity for `username` and `account_type`; editor-specific `value` and `label`; state `variables` override predefined `variables`; unknown names remain unchanged. No recursive template expansion. Values are inserted as text, not HTML. Predefined values are not copied into runtime state, so changes to the shipped file are visible unless a runtime override exists. Revert removes a runtime override. Reload values fetches the file without caching; local file mode requires Load values. Importing values replaces the in-memory dictionary only, not state or the repository.

Final-page More buttons now explicitly target the first page in their own sequence in the master JSON. For future data, if a Navigation/More entry has no destination/action, the engine follows parent links backwards only where the parent has a More destination to the current page. A single-page sequence stays on itself. Explicit destinations always win. Previous behavior is unchanged. Two one-page permission branches have provisional self-links because their completeness has not been verified. Draft edits survive More navigation.

## v0.5 — reference geometry and functional bindings

- `screen.layout.mode: "absolute"` uses normalized touchscreen coordinates instead of a generic grid. Every `entry.bounds: [x,y,width,height]` is a percentage of the entire screen, including the header. These are hand-estimated reference layouts, not calibrated pixel measurements. Keep the rectangle inside 0–100% on both axes. Existing grid-mode datasets remain supported.
- `screen.interaction.kind` supports `message`, `pin`, `currency`, `user_list`, `calibration`, and `calibration_done`. Data specifies message text, target screens, timeout seconds, PIN demo value, currency variable, quick amounts, and calibration points. These are purely browser-side demonstration interactions.
- `entry.workflow.kind` supports `start`, `set`, `vend`, `load_column`, `select_column`, `configure_column`, `configure_bills`, `configure_custom`, `record_drop`, `contrast`, and `rename_selected`. A workflow can act on synthetic runtime values or transition using its JSON destination. Do not include actual device credentials, hardware commands, or operational data. `remember_origin` and `return_to_origin` enable shared screens to return to their calling screen.
- `user_constraints` maps account types to stable setting-entry IDs (for `min_length`, `max_length`). The renderer consults committed values; unsaved drafts do not affect account creation. Saving a policy with min > max is rejected. The name editors use a simulator-only range of 1–60 pending exact observed limits. Existing accounts are not retroactively renamed or deleted when a limit changes.
- `simulation.columns` and `simulation.column_capacity` define synthetic starting columns and their capacity. Column counts and configured denominations are transient session data in v0.5. Committed policy edits still use existing localStorage / exported state. The initial counts and amounts are demo values, not an actual cash inventory. The demo PIN is a fictional value, not a real credential. PIN-policy settings, role permissions, and actual cash/door/device operations are not implemented.
- `reference_inventory` lists all 244 files in the newly uploaded archive. `linked` denotes a screen association (possibly a display-only preview), `partial transcription` denotes only part of the screen mapped, and `pending review` means not yet linked. Photos themselves are not distributed with the site because some contain real account and hardware information. Legacy photo references remain.
- `document-settings.html` opens the master JSON, filters settings/permissions, records confirmed editor values, constraints, and notes, and exports a replacement JSON. It creates `entry.documentation` (kind, notes). Do not overwrite the master until you have exported and backed up the file. Some specialized editors need new renderer support. Do not use this tool to record genuine credentials.

## v0.6 — explicit reference input layouts and readouts

`screen.readouts` is an array of static text objects (`text`, `bounds`). Bounds are normalized percentages of the whole screen. `interaction.kind: "reference_input"` describes a simulated input layout. `format` selects display formatting: keyboard, keyboard_numbers, number, money, masked, datetime, ampm, ampm_confirm. `initial`, `prompt`, `readout_bounds`, `destination`, `alternate`, and `variable` supply initial text, instructions, geometry, return route, alternate layout, and transient value name. `keys` is an ordered array of `{label,bounds,operation,value?}`; operations are append, clear, erase, shift, alternate, back, enter, meridiem, restart. `purpose` identifies supported demo rename and column-configuration workflows. Other inputs only preview text/number entry, with no actual device effect. `workflow.input_screen` routes existing denomination workflows to an explicit input screen. Reference input values are not committed settings; this does not replace the existing documented editor contract. `observations` retains account-specific alternate captured labels without merging them into universal permissions.

`reference_inventory` now has 244 linked photos and review notes on the 89 newly reviewed items. `photo_index` links all source references; original photographs remain external and private.
