# Tidel S4 Simulator v0.2

Unofficial browser-only menu/documentation simulator. No connection to a safe, real authentication, cash, or hardware. Source data: supplied `tidel_menu_data.json` (62 screens, 427 entries, 100 settings). The shipped JSON is byte-for-byte identical to the supplied file.

## Run / publish

1. Extract the ZIP. Keep `index.html`, `style.css`, `app.js`, `tidel_menu_data.json`, and `assets/` together.
2. For local use: open `index.html`, press **Load JSON** and choose the JSON. Browsers normally prohibit automatic fetches from `file://`.
3. For automatic loading, run `python3 -m http.server 8000` inside the extracted directory and visit `http://localhost:8000/`. For GitHub Pages, publish this directory as a static website. No backend or build step needed.
4. Replace only `tidel_menu_data.json` whenever the data changes, then refresh or use **Reload JSON**. Local file mode requires choosing the updated JSON again. No generated JavaScript copy, conversion utility, or embedded dataset.

## Files

- `tidel_menu_data.json`: sole menu data source; original documentation fields retained.
- `app.js`: generic renderer, validation, navigation, optional value editors, session state. No per-screen IDs or route table.
- `index.html`, `style.css`, `assets/tidel-logo.png`: reusable visual shell from v0.1, based on the clean reference screenshot.
- `DATA_FORMAT.md`: contract for future menu documentation.
- `menu.schema.json`: optional JSON Schema for editor assistance/validation.
- `examples/example_menu.json`: synthetic, non-Tidel test fixture for supported editor types; not actual S4 settings. Load with Load JSON to try the future editor features. Never merge it into the actual dataset.

## Behavior

All captured screens are accessible with the screen picker. Linked entries navigate to their exact destination IDs, including five Vend Control pages. Missing destinations show a gap notice. Some captured pages (e.g. the manager editor) have no inbound documented link; use the picker until the connecting screens are documented. No fake bridge, reference-only menu, or real PIN input. The source's six account-type choices take precedence over the two-button reference screenshot.

More/Previous with no destination remain visible and show a notice. For backwards compatibility, undocumented Save/Done/Cancel simulate committing/discarding the current settings/permissions branch and returning to its parent; Go Back without a destination uses the parent. These are generic simulator conventions, not verified device behavior. Add explicit action objects to override them (including `noop` or `notice`). All explicit destinations take precedence over these fallbacks. The JSON can define all buttons and their destinations, editor values, choices, labels, and layout; the renderer defines supported controls and state mechanics. More complex future input workflows may require an additional generic renderer/control type.

Settings without an editor show observed text and a missing-documentation notice; no guessed options or arbitrary label overrides. Future documented editors use exact JSON-defined values. Applying stages changes; Save/Done commits and Cancel discards within the inferred branch or explicitly defined scope. Session values are not written into the documentation JSON. Export downloads a separate JSON of draft and saved edits. Reset/reload clears session state; loading invalid JSON preserves the current dataset. All operations remain simulated.
