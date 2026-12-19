# Storage week acceptance

The seven stages delivered by wenlixxq are tracked in [Issue #27](https://github.com/lovlyDev/FormaCAD/issues/27) and issues #28–#34. See the integration candidate and its CI results in [PR #57](https://github.com/lovlyDev/FormaCAD/pull/57).

| Stage | Result under review |
| --- | --- |
| 1 · #28 | Session capture and rejection after closing or reopening. |
| 2 · #29 | Format comparison and actual FCP1 read timings. |
| 3 · #30 | Consistent reads of metadata, history and attachments. |
| 4 · #31 | Folder project, actual model write and reads from another process. |
| 5 · #32 | Second writer exclusion, process death recovery, copying and migration. |
| 6 · #33 | History, CADPACK, localized interface and legacy compatibility. |
| 7 · #34 | Regression tests, integration verification and handoff. |

FCP1 supports Windows and Linux. Local tests use synthetic data and controlled child processes. Physical USB/NAS, power loss and an installed EXE remain separate checks.

On Windows, 580 Rust tests with native OCCT and 11 smoke tests passed, along with ten additional checks using the real worker. The reopen check measured bounds of 40 × 20 × 10 mm and volume of 8,000 mm³ with a tolerance of 0.000001. The local format benchmark finished in 95.53 s. On the large FCP1 fixture with 128 revisions and 16 MiB of attachments, median capture and recheck took 104.5 ms for the complete view and 84.5 ms for metadata, with 12 samples per route. The database bytes stayed identical. These measurements come from a debug build on a local filesystem.

On Windows, the actual Tauri WebView and folder picker opened an independent FCP1 project. Two models were built using the editor. After restarting, Undo and Redo restored bounds of 40 × 20 × 10 mm and 80 × 20 × 10 mm. The actual `inspect_model` command measured volumes of 8,000 and 16,000 mm³ and areas of 2,800 and 5,200 mm², with six faces and 12 edges each. Both themes were checked in Russian on the first process and in English after restart. CTest passed all 24 cases.

The matrix lists tests matched against local and CI logs. Linux native CI at `4de0714` confirmed the actual WebView and transfer from FormaCAD 1.1.0 with the source files preserved. [Native CI](https://github.com/lovlyDev/FormaCAD/actions/runs/47646989934/job/146090528174)

## S01–S30

| ID | Tests and outcome |
| --- | --- |
| S01 | `managed_close_rejects_original_metadata_and_archive_without_refreshing_authority`; `approved_operation_cannot_write_after_close_or_reused_window_label` |
| S02 | `close_and_reopen_reject_both_project_and_archive_snapshots_without_writes`; `same_project_ids_and_reopen_never_substitute_original_source` |
| S03 | `close_during_project_capture_sql_wait_rejects_unchanged_source`; `close_during_full_recheck_sql_wait_does_not_refresh_original_session` |
| S04 | `project_history::status::session_tests::repeated_writer_acquire_and_other_project_lifecycle_do_not_stale_history` |
| S05 | `same_project_ids_and_reopen_never_substitute_original_source`; `closing_one_source_preserves_another_same_id_request_and_registry_is_bounded` |
| S06 | `missing_or_corrupt_asset_is_rejected_without_recovery_or_source_changes`; `rejects_tampered_payload_cursor_and_chain_seals_without_repair` |
| S07 | `explicit_recovery_replays_a_real_hot_journal_only_in_private_scratch` |
| S08 | `read_only_save_rejects_before_any_artifact_or_index_change_and_copy_succeeds`; `reader_can_copy_but_cannot_write_until_the_other_process_is_killed` |
| S09 | `reader_can_copy_but_cannot_write_until_the_other_process_is_killed` |
| S10 | `reader_can_copy_but_cannot_write_until_the_other_process_is_killed` |
| S11 | `rename_and_identical_directory_replacement_are_stale`; `vanished_folder_and_external_replacement_cannot_receive_a_late_write` (Linux CI) |
| S12 | `vanished_folder_and_external_replacement_cannot_receive_a_late_write` (Linux CI) |
| S13 | `vanished_folder_and_external_replacement_cannot_receive_a_late_write` (Linux CI); `recovery_refuses_a_source_changed_to_a_newer_commit_after_capture` |
| S14 | `abrupt_exit_exposes_an_intact_head_or_read_only_recovery_state` |
| S15 | `abrupt_exit_exposes_an_intact_head_or_read_only_recovery_state` (`AfterSqlCommit`) |
| S16 | `recovery_refuses_a_source_changed_to_a_newer_commit_after_capture` |
| S17 | `creation_is_readable_in_an_independent_process_without_app_index` |
| S18 | `deleting_the_app_index_leaves_the_folder_commit_reopenable` |
| S19 | `undo_then_fresh_process_read_and_reopened_redo_use_folder_history_and_artifacts` |
| S20 | `read_only_copy_under_foreign_writer_lease_preserves_source_and_independent_redo` |
| S21 | `moved_folder_exports_full_and_share_bundles_without_writer_authority` |
| S22 | `measure_scoped_reads` |
| S23 | `refuses_candidate_or_future_markers_without_installing_schema`; `oversized_journal_is_refused_and_oversized_history_cells_are_bounded`; `oversized_draft_leaves_no_files`; `malformed_batch_and_nonempty_selected_root_are_preserved_without_initialization` |
| S24 | `traversal_and_regular_files_are_rejected_without_writes`; `symlink_leaf_and_root_are_rejected` (Linux CI); `linked_or_replaced_assets_directory_receives_no_publication` (Linux CI); `junction_leaf_root_and_root_ancestor_are_rejected` |
| S25 | `moved_folder_exports_full_and_share_bundles_without_writer_authority`; `folder_export_rejects_source_destinations_and_closed_openings`; `unsupported_attachment_refuses_full_export_before_replacing_the_destination` |
| S26 | `verified_backup_precedes_conversion_and_new_process_can_read_and_redo`; `interrupted_migration_preserves_verified_backup_and_can_be_reproduced` |
| S27 | `real_worker_step_transfer_roundtrip`, `FORMA_LEGACY_1_1_SOURCE_UNCHANGED` (Linux native CI) |
| S28 | `original_folder_preview_stages_import_and_refuses_late_worker_close`; `independent_step_properties_use_original_folder_and_refuse_late_close` |
| S29 | `storage-folder-workspace.spec.ts` (RU/EN, both themes, keyboard shortcuts), Windows WebView (RU/EN, both themes) |
| S30 | `timeout_before_staging_leaves_other_work_and_does_not_replay`; `queued_close_or_cancellation_never_runs_worker_or_creates_project` |
