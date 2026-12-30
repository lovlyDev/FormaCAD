# Plugin API 1.0

The [M5 WIT directory](../plugin-api/wit/v1) defines the developer contract. Released 0.1 and 0.2 packages keep the [original contract](../plugin-api/wit/formacad-plugin.wit) named `formacad:plugin@0.1.0`. Importing viewport requires at least 0.2 and viewport.capture.

## Call boundary

Target `formacad:plugin@1.0.0`. The host world describes imports. The plugin world shows all exports. Select only the interfaces you need. The application grants permissions. Imports alone grant no rights. Project IDs and file paths cannot replace user consent.

| Export | Result |
|---|---|
| feature.build, importer.import-file | JSON array of CAD commands |
| command.run | Message and commands. Without model.write the array must be empty |
| exporter.export-file | Bytes for the host to save |
| panel.render | Declarative panel description |
| migration.migrate | Replacement parameters for an explicit feature upgrade |
| tool.handle | Begin, update, confirm and cancel. Only confirmation can propose model changes |
| overlay.draw | Theme-aware segments in millimetres |
| events.receive | Project opening, revision or selection notifications |
| job.step | Checkpoint for the next step or completed result |

Use UTF-8 JSON, millimetres and degrees. Errors carry a stable code and message. The host checks commands and the revision before committing changes in one transaction. Loading the contract leaves documents untouched and triggers no migration.

## Verification

From the repository root run `wasm-tools component wit docs/plugin-api/wit/v1`. Run `cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml --locked --lib plugins::contract_tests` to resolve both package versions and decode their binary WIT. See the [installation guide](plugins.md) for released plugins.

## Compatibility with 0.1 and 0.2

Both minors use the same ABI and keep api at 0.1 in the call context. Declare 0.2 in the manifest for viewport.capture. Installation checks import versions and permissions. Changing the minor alone grants no extra rights. The released_component_runs_unchanged_under_both_manifest_minors test installs the unchanged simple-gear WASM in two temporary profiles and checks the call results.

## Manifest 1.0

Check manifest.json against the [schema](../schemas/plugin-manifest-v1.schema.json) and [example](../schemas/plugin-manifest-v1.example.json). Set api to 1.0. Give each feature an integer schemaVersion from 1 to 65535 and declare migration when exporting a migration. The contributes section accepts up to 32 tools and 16 each of jobs, overlays and events. IDs must be unique within each list. The selection-changed topic requires selection.read. Validation grants no permissions and writes no project data.

## Running 1.0 components

Install the package in the plugin manager, review permissions and enable it. For a 1.0 manifest the host selects interfaces ending in @1.0.0 and sends api 1.0 in the context. Installation checks imports against permissions and verifies the declared exports. Calls link only granted imports. WASI is unavailable.

Commands, feature builds, imports, exports and panels can run. Additional interfaces are described below.

Each call uses a fresh Wasmtime instance. Default limits are 256 MiB of memory, 10 seconds and 5,000,000,000 fuel units. Run `cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml --locked --lib plugins::tests` to check recording requests, version and permission rejection, and resource exhaustion.

## PluginFeature in CAD IR v2

Select a 1.0 feature, fill in its form and confirm the build. The component returns add_parameter, add_feature, add_body and optionally set_body_source commands. At least one new feature is required. Use a command contribution to edit other entities. New identifiers start with idPrefix.

The host applies commands to the project snapshot through the Command API. In pluginFeatures in the same revision it records the plugin and contribution IDs, exact version and SHA-256 of the package, schema version, resolved form values, generated feature and parameter IDs and external feature dependencies. The package cannot submit this record in place of commands. The host checks references and exclusive ownership before publishing the model and build result through the existing CAD transaction.

An empty list is omitted. Revision diffs include changes to pluginFeatures. Reading the document does not invoke WASM. The v1_expansion_and_pin_survive_serialization_together test checks sphere model serialization, duplicate ownership and missing features. It does not check native geometry.

## Storage and explicit upgrades

Opening a project never installs packages or runs migrations. The revision stores the model program, precise STEP geometry and GLB preview using the existing storage route. Viewing, measuring and exporting the saved result do not require the package. Changes to a feature or its dependency chain check the active version, the registry digest and WASM availability. Restore the pinned version or explicitly upgrade the operation if the package is missing. Unrelated edits remain available.

Install and activate a newer package. In the same feature form, choose the upgrade action for the desired instance instead of creating another instance. Check the target version and confirm the project edit. The upgrade uses saved values instead of new feature inputs. Schema changes require migration.migrate. It receives the contribution ID, previous package version, parameters and context. Its JSON object result must pass form validation. The host builds again with the original prefix. Feature and parameter IDs and external references must remain stable. Changes to the expansion structure, downgrades and invalid geometry cannot be published.

The previous revision retains the original inputs and geometry for recovery via Undo. A folder project uses a one-time decision bound to the window, source and saved state. Plugin input comes only from that snapshot within the granted permissions. The folder route also supports model changes by commands and tools. Plugin file operations are not yet available there.

Checks include the explicit_upgrade_preserves_old_revision_and_requires_stable_ids Rust test and plugin-upgrade.spec.ts in Playwright for both locales and themes.

## Tools and context actions

Choose a tool in the palette or plugin menu. For tools or commands with when set to selection, open the feature tree context menu with a right click or Shift+F10. The selected feature ID is exposed through selection.current with selection.read permission.

The tool.handle arguments are the tool ID, phase, form JSON and context. Return an object with message and commands. The begin, update and cancel phases must return an empty command array and cannot request video capture. The dialog waits for a current response after each input change. Apply runs confirm through the standard project edit approval. Commands require model.write. Each phase uses a fresh instance. Keep inputs in the form and do not rely on WASM memory surviving between calls.

Checks include tool_only_returns_commands_on_confirmation and plugin-tool.spec.ts.

## Overlays

Toggle a plugin overlay from the palette. Select it again to remove it. Only one layer is visible in the current opening. Revision, selection or theme changes trigger a fresh request. The layer is hidden during comparison. Segments do not intercept pointer events or modify model history or geometry.

The overlay.draw export receives the contribution ID, light or dark theme and JSON context. The host accepts up to 4096 segments in CAD millimetres. Each coordinate must be finite and at most one million in magnitude. The default color follows the theme. Optional files assets/overlays/<id>.light.wgsl and assets/overlays/<id>.dark.wgsl may contain exactly one constant like `const overlay_color = vec3f(0.1, 0.4, 0.8);` within 256 bytes. RGB components are decimal literals from 0 to 1. Executable WGSL is rejected. Resources are checked during installation and use.

The overlay_draw_uses_theme_and_exact_active_version test exercises the component. Playwright plugin-overlay.spec.ts checks WebGL refresh and removal with mocked IPC.

## Events and background jobs

Specify subscription id and topic in contributes.events. The host calls events.receive for project-opened when opening a project, revision-changed on revision changes and selection-changed on selection changes. The last topic requires selection.read. Changes are coalesced with a 120 ms delay. Events cannot return CAD commands. Request notifications to display messages.

Start a contributes.jobs entry from the palette, fill in the form and run it. The host shows the current step. One job may run per window. Cancellation takes effect between steps. Changing the opening or revision interrupts the job. The result is displayed as text without editing the model.

The job.step arguments are the contribution ID, JSON parameters, optional checkpoint and context. Initially there is no checkpoint. Return pending with a string for the next step or complete with a result. Each string is limited to 64 KiB. The host keeps checkpoints in memory and checks the revision and source before each step. A job can take up to 128 steps and no new steps start after 120 seconds. Each step and event has Wasmtime limits of 2 seconds and 100 million fuel units. Interruption occurs at a WASM execution boundary.

The background_job_continues_from_opaque_checkpoint and rejects_undeclared_event_topics tests call WASM. The jobs_bind_cancellation_to_window_and_ticket test checks cancellation isolation.

## Feature SDK for Rust, TypeScript and Python

The [shared catalog](../../plugins/sdk/tests/catalog.json) defines ball, pin and plate. IDs must match contributes.features in the manifest. Use a positive length up to 10000 mm or reference a form field key. Use sphere for a ball, cylinder for a circular extrusion and block for a rectangular extrusion.

- [Rust](../../plugins/sdk/rust/mod.rs) supports Length::Mm, Length::Input, catalog and build. Include the module alongside serde_json. The [adapter](../../plugins/sdk/rust/guest.rs) shows WIT bindings via wit-bindgen.
- [TypeScript](../../plugins/sdk/typescript/index.mts) provides Length, Solid and Catalog types. On Node 24 run `node plugins/sdk/tests/typescript.mts`.
- [Python](../../plugins/sdk/python/formacad.py) supports Python 3.10 or later. Run `python -B plugins/sdk/tests/test_sdk.py`.

TypeScript and Python produce JSON at build time. FormaCAD runs only WASM. These helpers cover parametric solids. Use WIT directly for arbitrary logic and other exports.

Install the Rust wasm32-unknown-unknown target. From the repository root run `python -B plugins/sdk/build_feature.py plugins/sdk/tests/catalog.json catalog.wasm`. The script builds a module with WIT metadata in a temporary directory, refuses to overwrite output and leaves application dependencies untouched. The first build needs registry access. Set FORMA_SDK_WASM to the absolute output path and run `cargo test --locked --manifest-path apps/desktop/src-tauri/Cargo.toml --lib three_language`. The test converts the module into a component, installs a package in a temporary profile and builds all three operations via the Command API. Without the variable it checks the shared catalog and CAD IR.

## CLI and three sample features

The repository includes the [CLI source](../../plugins/tools/cadplugin/src/main.rs) and [example](../../plugins/examples/solids-v1/manifest.json). Run from the repository root. After the first command add plugins/tools/cadplugin/target/debug to the current shell PATH or use the full path to cadplugin. If CARGO_TARGET_DIR is set, use its debug subdirectory.

~~~sh
cargo build --locked --manifest-path plugins/tools/cadplugin/Cargo.toml
cadplugin init --dir my-plugin
python -B plugins/sdk/build_feature.py my-plugin/catalog.json my-plugin/plugin.wasm
cadplugin check --manifest my-plugin/manifest.json --wasm my-plugin/plugin.wasm --dir my-plugin
cadplugin pack --manifest my-plugin/manifest.json --wasm my-plugin/plugin.wasm --dir my-plugin --out dist
cadplugin inspect dist/basic-solids-1.0.0.cadplugin
~~~

The init command creates a new directory with a sample project. Set your own ID, author, repository and translations for a new project. Archive names follow the ID and version. The [TypeScript](../../plugins/examples/solids-v1/catalog.mts) and [Python](../../plugins/examples/solids-v1/catalog.py) scripts both print the example catalog as JSON. Save the output in UTF-8.

The check command assembles an archive in memory and checks basic fields, paths, size limits, import versions, permissions and declared component exports. The pack command also creates a new file without overwriting existing output. The inspect command checks an existing archive and prints its SHA-256. FormaCAD performs full schema and permission checks during install preparation.

Install the archive through the plugin manager in a test profile. Check that it requests only model.write. Build a ball, pin and plate sequentially in a blank project. Check revision creation and Undo. To test a package without installation in your working profile, set FORMA_SDK_PACKAGE to the absolute archive path and run the three_language test. The archive takes precedence over FORMA_SDK_WASM.
