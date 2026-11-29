# Tidel S4 Simulator v0.4

Unofficial, browser-only documentation simulator. It does not connect to a safe, authenticate actual users, handle real cash or operate hardware. The menu database is derived from the corrected 2026-11-29 workbook (62 screens, 427 entries, 65 photos, 100 policy settings and 32 permission entries).

## Run / publish

Extract the ZIP and publish the directory through GitHub Pages or serve it locally using `python3 -m http.server 8000` and open `http://localhost:8000/`. No build step or backend. All four JSON files automatically load when served over HTTP(S). When opening `index.html` directly, browser file restrictions require **Load JSON** for the menu and optionally **Load presets** / **Import state** for the other files. Use **Load values** to import predefined_values.json in local-file mode. The local-file fallback has a single demo root account until presets are imported.

## Four independent JSON files

- `tidel_menu_data.json` — canonical menu definitions, layout, exact observed labels, optional editors and navigation. Replace this whenever documentation is revised. `MAIN`, `USER-1` and `USER-2` replace the previous `HOME`, `ROOT-1` and `ROOT-2` IDs. Stable entry IDs are assigned using current screen IDs and positions; preserve them even when reordering entries.
- `predefined_users.json` — seed roster, allowed account types and initial selected user. Demo identities only. Add or change the presets here. Existing browser state takes precedence; **Reset configuration** restores shipped defaults (or imported presets, if the seed state has `users: null`). **Load presets** replaces current roster and settings after confirmation.
- `predefined_values.json` — default scalar template variables, loaded separately from menu and state. Replace this file and refresh or click Reload values. Existing runtime overrides take precedence. Load values imports a temporary default dictionary (for the current page session); export state saves overrides, not defaults.
- `simulator_state.json` — shipped initial editable state, separate from documentation. `users: null` means seed from presets. **Export state** downloads the real current roster, account types, selected user, custom variables and committed settings as JSON. **Import state** restores a snapshot. Browser localStorage stores edits automatically; static hosting cannot rewrite a repository/server file. Replace the shipped state file manually if desired. Changes to the shipped JSON will not overwrite existing browser state unless reset/imported.

## Configuration and login

Select a demo user above the touchscreen, then press Log In. The captured User Menu uses `{username} ({account_type}) 1` and page 2. A separate active session means changing the next login selection does not rename the currently logged-in user. Returning to MAIN logs out. Screen picker is an unrestricted documentation preview, not an authentication mechanism. Only the Executive menu is documented; other roles deliberately preview the same recorded menu with a warning, not verified access rights. No real PINs should be entered or stored. Manager account editing screens describe the account being edited, not the logged-in identity, and retain their captured/redacted wording until documented.

Add arbitrary scalar custom variables to state via the configuration panel. Templates resolve `{variable_name}` in displayed titles, labels and paths, including editor option labels. Unknown placeholders stay visible. Username/account_type are reserved for the active/selected user. The main screen software version and report printer model now use predefined variables. Resolution priority: session identity / reserved editor placeholders, runtime state overrides, then predefined values. Revert removes an override. The menu JSON contains simulator-only `action.session` login/logout metadata, not a claim about the actual login sequence.

## Menus and setting values

The renderer loads exact destination IDs. Missing destinations show notices; inaccessible manager-edit branches remain accessible through screen picker. More on a final page wraps to the first page of its own sequence. Explicit JSON destinations take precedence; an empty More follows the parent chain only while each parent has a More link to the child. Two incompletely documented single-page permission branches provisionally loop to themselves. Undocumented setting options are not invented. Save/Done/Cancel use generic simulation conventions unless explicit actions are documented. Future documented editors store drafts until Save/Done; committed values persist in state keyed by entry ID; invalid or no-longer-present values are not applied. Reset (toolbar) clears saved/draft settings but retains users/variables. Export demo edits includes drafts; Export state includes only committed settings.

## Supporting files

`DATA_FORMAT.md` defines the menu and state contract; `menu.schema.json` provides menu validation; `examples/example_menu.json` is a synthetic editor fixture. The corrected workbook is supplied separately. All UI and config operations are local simulations. Test coverage: menu JSON schema, ID links, counts, and Chromium in-memory rendering with mocked fetch and storage (direct navigation blocked by test environment). Live HTTP/GitHub Pages deployment and actual browser storage/download behavior require user-side verification.
