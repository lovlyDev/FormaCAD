# Forma documentation

[README](../../README.md) · [Русский](../ru/index.md) · [Project status](status.md)

These guides describe the consolidated 1.2.6 candidate and its limits. Final packaging and publication are tracked in [status](status.md); [release notes](../releases/1.2.6.md) supplement topical documentation.

## For users

- [Exact pair measurements](pair-measurements.md): two captured elements of one saved body, minimum distance and explicit angle conventions.

- [Sections from a selected CAD face](face-sections.md): authoritative planar-face references, signed offsets and whole-STEP results.

- [Circular constructor measurements](circular-measurements.md): exact radius, diameter, cap planes and tracked cylinder references.

- [Exact selection measurements](reference-measurements.md): authored references, checked inputs, units and read-only evaluation.

- [Using Forma](using-forma.md): dashboard, workspace, settings, themes, and languages.
- [Projects, history, and transfer](projects.md): cards, pinning, deletion, revisions, and `.cadpack`.
- [Modeling and CAD IR v2](modeling.md): parameters, features, bodies, validation, and compatibility.
- [Checked host model transactions](model-apply-transactions.md): shared application route, permissions, temporary output, cancellation, and commit checks.
- [Persistence after commit](postcommit-persistence.md): guarded mirrors, recoverable publication and revision notifications.
- [2D sketches and constraints](sketches.md): drawing, planes, constraints, and limits.
- [AI assistant and permissions](ai.md): providers, context, confirmations, and failures.
- [Verified CAD selection in AI requests](ai-selection-context.md): host checks, sealed artifacts, and revision-scoped topology.
- [Operation-owned topology references](topology-references.md): supported transformed box edges, reference validation, and limits.
- [3D viewer, measurements, and files](viewer-and-files.md): camera, selection, import, and export.
- [Data and recovery](data.md): directories, backups, and persisted preferences.
- [Settings, localization, and updates](settings-and-updates.md): themes, language, versions, and persistence.
- [Plugins](plugins.md): install from a file or the catalog, permissions, settings, removal and limitations.
- [FormaCAD account](account.md): optional browser sign-in, rights and offline mode.
- [Releases and updates](releases.md): publication state and update installation.
- [License and code signing](code-signing.md): GPL-3.0, installer signing policy, roles and privacy.
- [Installing with winget](package-managers.md): the Windows install command, the token and automatic catalog updates.

## For developers

- [Plugin platform](plugin-platform.md): specification of the `.cadplugin` format, `manifest.json`, permissions, the host interface, GitHub publishing and the `plugins.formacad.ru` catalog.
- [Plugin API 1.0](plugin-api-v1.md)
- [Plugin author guide](plugin-authoring.md): project layout, building a WASM component, manifest, checks and GitHub releases.
- [Architecture](architecture.md): React, Rust, worker, and CAD kernel boundaries.
- [Code map and data flows](internals.md): modules and the model-edit path.
- [Development and local builds](development.md): environment, tests, and packaging.
- [Maintaining documentation](documentation.md): the required process after every feature.
- [Roadmap and references](roadmap.md): work still open before 2.0.
- [Contributing](../../CONTRIBUTING.md) and [security](../../SECURITY.md).
- [Change index](changelog.md): every version note in one place.

- [Sketch construction lines](sketch-construction.md): diagonal dimensions, constraints, storage and limits.

- [Sketch profiles and holes](sketch-profiles.md)
- [Sketch diagnostics](sketch-diagnostics.md)

- [Point constraints and profile editing](sketch-constraints.md)
- [Named parameters and dimensions](cad-parameters.md)

- [Model editor](model-editor.md)
- [Exact draft model preview](model-preview.md)




[Typed AI edits and link commands ](command-api.md): revision-bound batches and explicit coordinate unlinking without movement.

[AI candidate review ](ai-candidate-review.md): interactive geometry and structural comparison before explicit acceptance.

- [Model undo and redo](project-history.md)

- [Self-contained project storage](project-storage-v2.md)

- [Native operations and parity](modeling-parity.md)
- [M4 — modeling tools II](modeling-ii.md)
- [Thicken a selected face](thicken.md)
- [Mirror modeling operations](mirror-features.md)

- [Operations on imported STEP](imported-step-features.md)

- [Project access and read-only mode](project-access.md)

- [Exact model sections](model-sections.md): viewport controls, saved view preferences, clipping and native curve lengths.
- [Heavy CAD task queue](cad-task-queue.md): global worker slot, waiting and cancellation.

- [Pure project snapshots](project-snapshots.md): consistent reads for copies, packages and measurements without implicit recovery.


- [Two-PC collaboration](collaboration.md): Git source and separate user data.

- [Shared 2.0 scope and acceptance](../architecture-2.0.md).
- [Viewport and modal transforms (M2)](viewport-transforms.md): G/R/S, F9, selection, visibility, views, pie menus and snapping.
- [AI prompt for alternating development](collaboration-ai-prompt.md).
- [Storage program: audit and limits](storage-program.md).
- [Storage format comparison](storage-formats.md).
- [Folder format decision](storage-format-decision.md).
- [Repository read contract](storage-contract.md).
- [Pure backend project catalog](storage-catalog.md).
- [Transfer selected STEP into a new folder](storage-step-transfer.md).
- [Independent folder Rust host API](storage-folder-host-api.md).
- [Workspace areas and editors](workspace-areas.md): project/workspace tabs, split/join, stable viewport, contextual properties and navigation settings.
- [Preparing Blender workflow adaptations](blender-parity.md): research method, local evidence, checks and limitations; [topic notes](../parity/blender/README.md) and [2.0 gap inventory](../parity/blender/readiness.md).

- [Offset profile](offset-profile.md)

- [Variable radius fillet](variable-fillet.md)

- [IGES exchange](iges.md)
- [Storage program: audit and limits](storage-program.md).
- [Storage format comparison](storage-formats.md).
- [Folder format decision](storage-format-decision.md).
- [Repository read contract](storage-contract.md).
- [Pure backend project catalog](storage-catalog.md).
