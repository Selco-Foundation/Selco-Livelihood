# E4H bug list check: fix progress (resumed and continued 2026-12-22)

Source: `new-ui-bug-fixes.md` (52 E4H entries), checked against the Livelihood new UI.
Full audit table: `E4H_BUG_AUDIT.md` (PRESENT 10 · FIXED/AVOIDED 18 · NOT BUILT YET 17 · N/A 7).
Design inventory (separate task): `DESIGN_VS_OLD_UI.md`.

Paused at the user's request to build P5 and I1–I9 first. Resume here after those.
State when paused: all 424 app tests pass, analyzer at the 52-issue baseline, 96 keys, 0 conflicts.

## Done (with tests)

| # | Bug | Fix |
|---|---|---|
| 18 | AMC code page stuck on a spinner after a second offline tap: Bloc drops a state equal to the current one | `AmcOtpBloc` emits loading first on every Submit and Resend, also offline (`lib/blocs/amc_otp/amc_otp.dart`). Test: "offline twice" in `test/amc_test.dart` |
| 6a | The hub waited for any visit's send result (app-wide `ScheduleVisitSubmitBloc`) | Success and failure states carry `scheduledVisitId`; `sendAmcReport` waits for its own visit only (`scheduled_visit_submission.dart`, `amc_report_data.dart`, old `amc_media_upload.dart` callbacks updated) |
| 2b | Back left the hub while sending | `PopScope(canPop: !_sending)`, and the back arrow does nothing while sending (`amc_report_hub_page.dart`) |
| 1b | Double tap on a hub step opened it twice | `_opening` guard in `_open`. Test: "a quick double tap on a step opens it once" (fails without the guard) |
| 2 | Locked Submit didn't say what is open | Toast "Finish the other steps first" + "Still open: …" (new key `NEW_UI_AMC_STILL_OPEN`). Tests in the hub group |
| 31 | Rework photos taken from every non-reading document | `amcServerPhotoIds`: only `AMC_VERIFICATION_PHOTO` or untyped documents. Test "from the server: only verification photos" |
| 9 | Server errors shown as "No network"; a 500 with nothing saved showed "No AMC visits" | `PaginatedScheduledVisits.serverFailed`; the repository rethrows a server error when nothing is saved (failure state + Retry) and marks the saved copy otherwise; the AMC list shows `NEW_UI_AMC_SERVER_COPY` instead of the offline text. **No test yet**: add one in `test/features/amc_list_test.dart` (its fake fetch can return `serverFailed: true`, and throw for the empty case) |
| 50 (part) | Offline text didn't say the list may be partial | `NEW_UI_AMC_OFFLINE` English now ends "…; the list may not be complete." |
| 9 (test) | — | Test added: "a server error with a saved copy is told apart from no network…" in `test/features/amc_list_test.dart` |
| 1a | Old success pages sent the new UI to the old lists | Fixed by I6/I7/I9: the new UI no longer opens the old success pages (`FieldReportSentRoute` goes to Home → Installations). The old pages stay untouched until X1 removes them |
| 6b | Pending code page 2 skipped a server visit | `PaginatedScheduledVisits.serverItems`; `AmcTabData` pages by the server items received (`_serverOffset`), not by the cards shown. Test: "Pending code: this phone's sent visits do not push the next page past a server visit" |
| 5 | Home downloaded every SCHEDULED visit twice | `ScheduledVisitRepository` shares a download still on its way for the same search text (never a finished one, so reloads stay fresh). Test: `test/features/amc_scheduled_download_test.dart` |
| 48 (card) | AMC card said New while the hub had steps done | `AmcTabData` reads `amcReportProgress` (the hub's own source): In progress when System Status, the form or a photo is saved. Test: "New AMC Report: a visit with any hub step saved is In progress…" |

## Still to do

| # | Bug | Plan |
|---|---|---|
| 48 (count) | Home / tab "Pending code" count is the server total, while the tab also lists this phone's sent visits (`home_counts.dart`) | Needs the list's own rule (prefilled visits) applied to the count; with `limit: 1` the count can't know which phone visits the server already has. Fix with N2 (Home counts API) or by counting the merged list once |
| 50 | Portrait not locked (no `setPreferredOrientations`, no `screenOrientation` in the Android manifest; iOS allows landscape) | **Ask the user**: the old app didn't lock either (E4H did) |
| 46 | One-role Home band ends square (field_ui `screens/home_screen.dart:61`) | Check against the SETU design before changing |

## Rules added to NEW_UI_PLAN.md (R10, 2026-12-22)

- Busy flags: never clear a busy flag only when a new bloc state arrives (Bloc drops equal states). Emit a loading state first, or give the page its own bloc (#18).
- App-wide blocs: every result state names the record it is for; screens wait for their own record (#6a).
- Sort before paging with one comparator; reload when the sort key changes; offline, filter and sort every saved card (#37–39).
- Camera: "how many may be picked" is separate from "how many shots" (#40).
- One progress source: lists, cards and Home show what the hub shows (#48).
- Request keys: check them against the server's criteria class before faking a call. The AMC server criteria already have `districts`, `blocks` and `delayed` (#49, #52): the AMC District / Block filter may not need N3 for the query itself, only for the choices.
- Offline banner says the list may be partial; portrait lock if the user agrees (#50).
