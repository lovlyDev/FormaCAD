# Программа хранения: проверка основы

[Документация](index.md) · [English](../en/storage-program.md) · [Снимки](project-snapshots.md) · [Приёмка этапов 1–7](storage-acceptance.md)

Ответственный: wenlixxq; приёмка и слияние: lovlyDev. Основа локальной ветки
`codex/storage-week` первоначально — `abe2e054cb4b4f807aa89195825edd0e4e82c62a`.
PR №5 подтверждён объединённым через API; 29 октября принят актуальный `main`
`4834e1020f755d4a158a105fc63965315d9c78c1` обычным merge в своей ветке.
Локально авторизованный аккаунт wenlixxq имеет рабочий API-доступ;
ошибка 403 отдельного подключённого аккаунта не относится к этой авторизации.
Программа закреплена в [Issue №27](https://github.com/lovlyDev/FormaCAD/issues/27),
этапы — №28–34; область Issue №3 прочитана и остаётся исключённой.
Версии, релизы, установка и область native/Cargo/worker исключены из изменений.

## Архив проверки на 4 ноября 2026

`7e02a7c` прошёл strict Clippy без native client и 92 теста папочного backend
(0 failed, 5 ignored) в
[run 41736623409](https://github.com/lovlyDev/FormaCAD/actions/runs/41736623409),
job `126267360681`. Включены SQL authorizer с запретом event reads, отказ
history/copy/write повреждённому archive и original-view проверка после внешнего
commit. Следующий обязательный native-client gate снова остановился на известном
snap E0609; весь run остаётся красным.

`2423200` совмещает принятую владельцем основу `6a882fe` с задачной веткой;
конфликты были только в RU/EN i18n и разрешены объединением ключей. Версия 1.6.1,
Cargo/lock/Tauri и release-файлы унаследованы из main без задачного изменения.
Локально на совмещённом коде прошли frontend build, 294 unit tests в 104 файлах,
51 browser test (41 native-fixture skip, 0 failed), i18n 1480, docs 172,
migrations и Rust formatting. Две пустые строки EOF в settings-and-updates
унаследованы из main; собственные staged изменения прошли diff check.
Current-head remote CI ещё не подтверждён. Эти результаты не доказывают native
geometry или подключённый пользователю folder UI.

Активен этап 4; этапы 5–7 не завершены. В задачную ветку принят `main`
`a4aec3e6` с M2; согласованный патч сохраняет amend/Undo и исходный storage
сеанс. [Rust host API](storage-folder-host-api.md) подключает FCP1 к обычной
поддерживаемой сборке и общему reader без app SQL. На `ca66156` strict Clippy
без native client и четыре API-теста прошли в
[run 41607907708](https://github.com/lovlyDev/FormaCAD/actions/runs/41607907708).
Полный run красный: обязательный native-client gate нашёл E0609 нового snap
consumer. Точный однострочный патч затем одобрен lovlyDev 4 ноября и применён в
`1b54cd4`; его новые native-проверки ещё выполняются. Scope зафиксирован в
[Issue #31](https://github.com/lovlyDev/FormaCAD/issues/31#issuecomment-6599119794).

На `edd2f92` production V2 backup/migration API прошёл strict Clippy без native
client и все шесть API-тестов в run `41609704135`; полный run снова отклонил
известный snap E0609. Windows/Linux/macOS ARM Quality jobs прошли. Отдельное
macOS исправление ограничивает writer stamp поддерживаемыми Windows/Linux,
не выключая macOS jobs. Разделение metadata/archive теперь добавлено в FCP1,
но требует текущих регрессий и замеров. UI/index, настоящая fixture 1.1 и hardware gates остаются
незавершёнными. Исторические результаты ниже относятся только к указанным SHA.

## Приёмка этапов 1–3

Ветка `codex/storage-1-3-acceptance` переносит этапы #28–#30 на
`main` 7b3d31f с M3. Каталог открывает проект через отдельное чтение
снимка, сохраняя состояние текущей модели до получения ответа. Привязка
курсора M2 использует проект из того же снимка, что и захваченная
геометрия. Самостоятельная запись во внешнюю папку остаётся в этапе #31.
## Исправление сеанса общего снимка

Пользователь продолжает пользоваться существующими чтением вложений,
копированием и экспортом. Дополнительных действий и настроек нет.
`CommittedSnapshot` теперь удерживает исходный внутренний `ReadSession`:
он захватывается до SQL, проверяется после каждого SQL await и перед возвратом.
При повторной проверке сохраняется исходный token, а новый захват не даёт
старому ответу действительность. Close/reopen отклоняет старый ответ с
существующим переводимым `PROJECT_SNAPSHOT_CHANGED`; обновите проект и
повторите действие. Читатель не получает writer lease и не выполняет recovery.

| Потребитель | Маршрут | Граница |
| --- | --- | --- |
| Статус истории | capture_controls → model context/cursor → recheck | Исходный token/raw seals, без строк чата/CAS/архива; полный fallback для inline/неканонического зеркала; семь регрессий на 12acee6 |
| Описание и список ревизий | read_project_snapshot → ProjectRepository capture/recheck; каталог list_managed | Pure mixed-catalog/target тест прошёл на e10c643; UI target-read и guards добавлены в 7a6a91d, текущий CI отдельно |
| Структурный diff ревизий | compare_ir_revisions → ProjectRepository → capture → recheck | Шесть stale/purity регрессий прошли на d089e6c |
| Вложения | capture_project → ограниченное чтение/hash → recheck | Получает общий lifecycle-контроль |
| Копирование | capture_with_history → artifacts → recheck → persist | Запись назначения выполняется отдельно |
| CADPACK | capture_with_history → artifacts → recheck → publish | Публикация после optimistic recheck |
| Свойства STEP | capture_project → worker → recheck | Регрессия позднего close/reopen прошла на f20a146/12acee6 |
| Preview | capture_project → worker → cleanup → original recheck | Поздний close/reopen и ожидание cleanup mutex проверены; доставка остаётся optimistic |
| Сечения | capture_project → STEP IO/worker → original recheck и artifact seals | Поздние manual/face/pair регрессии прошли на f20a146/12acee6 |
| Измерения | snapshot::read → CommittedSnapshot → worker → recheck | Исходный lifecycle и отдельное сравнение geometry seals; metadata-only save сохраняет запрос |

Коррекция измерений удерживает исходный lifecycle до/после geometry recapture,
сохраняя существующее поведение metadata-only save. Подробности и границы
native-проверок — [в согласовании](../integration/storage-measurement-session.md).
Новый workflow `Storage native consumers` исполняет три host suites; наличие
workflow ещё не означает успешный результат исправленного head.

Проверка `d089e6c016cb5e03efb9c6d391a2d475ec36b0fe` завершена:
[Quality 41137407828](https://github.com/lovlyDev/FormaCAD/actions/runs/41137407828)
прошёл функциональные Windows/Linux/macOS ARM/Intel jobs, frontend и CAD;
весь run имеет failure из-за отдельного security job с существующим
Wasmtime 50.0.0 (RUSTSEC-2026-0422/0423/0424). Linux library: 274 PASS,
0 FAIL, 5 ignored. Все шесть structural diff tests и две новые lifecycle
регрессии прошли.
[Storage native consumers 41137407525](https://github.com/lovlyDev/FormaCAD/actions/runs/41137407525)
подтвердил 330 library PASS / 5 ignored, 11 worker PASS, face host 7,
pair host 7, reference host 9 PASS. Все три metadata-only queue regressions
и close/reopen после настоящего worker прошли. Это проверенная основа следующего
потребителя этапа 3; вся программа не завершена, приёмка остаётся у lovlyDev.

## Ограничения и следующая работа

Гарантия optimistic: состояние проверяется в определённые моменты, дальнейшее
изменение после последней проверки не блокируется. Сеанс теперь удерживает OS
identity корня и существующих каталогов источника: Windows volume/file ID,
Unix device/inode. Открытые read handles предотвращают повторное использование
удерживаемой identity и не дают writer lease. Путь сравнивается вместе с identity;
rename, подмена по тому же пути и появление ранее отсутствовавшего каталога
отклоняют старый снимок. Symlink/reparse/junction в корне и цепочке пути запрещены.
Файловая система без поддерживаемого Windows file ID отклоняется, без fallback
на даты. Сохранение файловых handles не является доказательством гарантий NAS.
AccessRegistry индексируется ID, а не backend/location. Эти ограничения требуют отдельных
изменений перед готовностью следующего этапа. Внешняя папка ещё не является
самостоятельным write backend. Проверки основы этапа 1 завершены на SHA ниже;
приёмка и слияние остаются у lovlyDev. Программа целиком не завершена.

## Воспроизводимая проверка

Реестр использует короткую блокировку общей карты только для получения
`Arc<Mutex<ProjectState>>`. IO, получение OS lease и owner JSON защищены отдельным
mutex проекта. Медленный источник не удерживает общую карту. Сеансы, epoch и
Weak writer guard остаются в состоянии проекта; release сохраняет lease, пока
есть in-flight WriteGuard, и не удаляет lock-файл.
Новые `project_access/registry_tests.rs` проверяют работу другого проекта при
удерживаемом gate первого, release/reacquire с живым guard и transient write.
Дополнительная регрессия статуса истории проверяет закрытие во время SQL recheck.
Проверки исходного token выполняются после обоих SQL await захвата курсора.

`project_repository/location/tests.rs` проверяет неизменённые/отсутствующие пути,
подмену листа/родителя/корня, traversal, обычные файлы и платформенные ссылки.
Два теста общего снимка проверяют подмену каталога с неизменным SQL и одинаковые
project IDs/payload в двух разных корнях. Они прошли Quality на `1ad4937`;
последующие изменения требуют своего прогона.

Проверка записи истории выделена в чистый `project_history::prepare_commit`.
Она возвращает закрытый тип с проверенным cursor/event; SQL writer использует
ту же функцию внутри своей транзакции. Правила append, metadata, undo/redo,
неизменяемых ревизий и проверки исходного PreparedHistory сохранены. Это основа
адаптера, а не новый маршрут записи: внешняя папка пока не подключена.
Восемь тестов проверяют правила и SQL state/event с rollback без изменения источника.

Новые тесты находятся в `project_repository/legacy/session_tests.rs`:
close/reopen для project/archive, закрытие во время SQL capture и SQL recheck.
Пулы исчерпываются явно, future опрашивается до pending; sleeps не используются.
Проверяется отказ и неизменность логического источника; SQL-тесты также сравнивают
файлы. Существующие семь тестов статуса не дублируются.

Команда: `cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml --locked --no-default-features --lib project_repository::legacy`.
Фикстуры синтетические; это не проверка настоящей геометрии, USB/NAS или установленного UI.
Результат исполнения фиксируется отдельно; наличие теста не означает PASS.

Локальная проверка 29 октября 2026: rustfmt и `git diff --check` прошли;
check:docs — 108 документов, check:i18n — 1149 сообщений,
check:migrations и check:version прошли на первоначальной основе 1.3.0.
После получения main версия 1.5.1 унаследована от владельца; задачная правка
не меняет версионные файлы относительно main. Проверки новой основы — отдельно.
Rust-тесты не выполнились: после загрузки зависимостей компиляция остановилась
на `linker link.exe not found`. Штатный `scripts/windows-env.ps1` также
остановился: отсутствует `C:\Program Files (x86)\Windows Kits\10\Lib`.
CI своей ветки и строгий Clippy не подтверждены. Установщик не собирался.

## Проверенная основа этапа 1

[Quality 40869695219](https://github.com/lovlyDev/FormaCAD/actions/runs/40869695219)
успешен на head `1ad4937569edb2aaf86ba3f7407b48c2f7b6cb34`: Windows, Linux,
macOS ARM/Intel, frontend, CAD Python и security. Rust library Windows/Linux:
249 passed, 0 failed, 3 ignored (benchmark и служебные helpers). Strict Clippy
и fmt прошли. Frontend: 215 тестов / 75 файлов; browser 45 passed / 35 skipped
без нативных fixtures, поэтому installed/native UI этим не подтверждён.
[Storage comparison 40869695213](https://github.com/lovlyDev/FormaCAD/actions/runs/40869695213)
на том же head прошёл strict Clippy с `native-worker-client` и benchmark.

Настоящий Linux worker отдельно проверен в
[Quality 40868152101](https://github.com/lovlyDev/FormaCAD/actions/runs/40868152101),
job 123428058352, head `147a0dd05e1a15c94c7656b9569eca4f028b795c`:
292 library passed / 0 failed / 3 ignored и 11 worker passed. Включена новая
`close_and_reopen_after_real_worker_rejects_unchanged_measurement_source`.
Шесть согласованных файлов измерений между `147a0dd` и `1ad4937` идентичны;
это проверка соответствующего маршрута, а не всего более позднего head.
В этом старом Quality другие jobs падали на уже исправленном benchmark lint;
весь старый run не объявляется зелёным.

После этой основы этап 2 продолжается; локальные правки SQL-компаратора ещё
не входят в указанное подтверждение. USB/NAS, полный новый folder write маршрут,
поздние pair/face ответы и установленный UI остаются отдельными gates.

Навигационная регрессия отдельно переключает проекты A/B с одинаковыми revision ID и body ID в непрозрачном тестовом model program: поздний ответ A не заменяет B. Проверены пять navigation-тестов после усиления фикстуры. Это проверка frontend identity/generation, не корректности CAD-документа или ядра.

## Кэш зависимостей собственных проверок

В storage comparison/native workflows `Swatinem/rust-cache@v2` сохраняет кэш
зависимостей и при ошибке job (`cache-on-failure: true`). Стандартные ключи
toolchain/Cargo environment сохранены; workspace crates не включены в кэш.
Результаты тестов, source SHA и compile gates этим не заменяются. Настройка
уменьшает повторную компиляцию неизменившихся зависимостей после исправления
нашего кода; фактическое ускорение нужно оценивать по времени следующих runs.
Quality владельца, Cargo и версии не меняются.
Параметр описан в [документации rust-cache](https://github.com/Swatinem/rust-cache#configuration).
