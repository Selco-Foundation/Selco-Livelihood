# Livelihood (SETU) app – work plan

The Livelihood field app gets its new UI in this folder (`frontend/mobile-apk`, a copy of
`mobile` at `3e552aeb6`; `mobile` stays untouched and keeps shipping until the switch-over).

The Livelihood field app gets the new UI the same way E4H did: phase 1 puts
new screens on the existing data layer, module by module; phase 2 replaces
the rest under the screens, step by step. The app keeps building and stays
releasable after every part. No rewrite from scratch.

Design source (outside the repo): `Saura_eMitra/Livelihood-Design/`
- `Livelihood-Prototype.html`: every designed screen, flow and copy text.
- `Livelihood-Design-System/`: tokens, 51 component guidelines, icons, SETU logos.

Reference build: `Saura_eMitra/E4H_Digital_Platform/frontend/mobile-apk`
(E4H phase 1 done, X1 built 2026-12-17). Its plan is that folder's `NEW_UI_PLAN.md`.

## What the design is

The Livelihood prototype is the E4H prototype with three changes (checked by
diffing the two prototypes: about 160 changed lines of 2,100):

1. **Re-skin.** Green `primary` (#1A6B2F) for actions and progress, deep teal
   `secondary-500` (#134738) for the chrome (header, side menu, Overview band,
   step-number and icon badges, info toast, date/time pickers, video cards).
   Home status rows Assigned / Projects / Pending code keep E4H blue
   (`blue-50` / `blue-600`) so they don't read as success green.
   Same Poppins type scale, spacing, radii and the same 51 components.
2. **SETU brand.** SETU logos (`assets/Logos`), splash = the SETU logo
   animation (GIF in `assets/Logos/SETU_Logo_Animation.gif`) instead of E4H's
   drawn dome, "Solar panels on a rooftop" hero on login.
3. **One centre, several assets.** A card is a centre with one or more assets
   (Solar System, Roti Machine, Atta Kneader, Chakki Machine). Each asset has
   its own chip, Serial No. or spec line, State, Start Date ("-" while New),
   Filled % and actions. Two layouts: `tabs` (asset pills, one panel; used
   first in every list tab) and `stacked` (a panel per asset; 2–3 assets
   only). Collapsed card: "N assets". Expanded card: end user phone.
   Filter sheet gains an **Asset** category. The report hub title becomes
   centre name + asset name; "Continue where you left" names the asset.

Everything else (splash, login, Overview with Installation / AMC tabs, Due
cards, Needs your attention rows, Installations tabs Assigned / Approved /
Pending approval / Rejected, search, sort, filter, bookmarks, 7-step report
hub, unit steps, scan, BOM, system parameters, photos, invoice and send with
completion code, sending / sent / not sent, rejected fix mode, download,
help, privacy, terms) is the E4H design in green.

**Not in the design** (built from field_ui components and the nearest
designed pattern, as E4H did): the machine report, AMC screens beyond the
Home counts, AMC system status, AMC view schedule. Forgot password is
in the design but dropped for Livelihood.

## Current Livelihood app vs E4H old app

Livelihood was built from E4H patterns, so most flows already line up. What
differs and shapes this plan:

| Area | Livelihood today | Effect on the plan |
| --- | --- | --- |
| Roles | One installation role (field staff, `INSTALLATION_REPORT_PART_A_EDITOR`) + AMC; role selection page | No supervisor review (E4H I8) and no Assessment (E4H S1–S2). Home tabs replace role selection. |
| Assets | One activity facility = one asset; `componentType` SOLAR or MACHINE; machine name guessed in `resolveMachineAssetName` | Centre grouping needed (backend N1); machine report is a new flow |
| Solar report | `OverallAssetSummaryPage` + in-memory `SolarInstallationDraft` (`installation_draft_repository`), asset flow pages, `DynamicBomFormPage`, `InstallationImagesPage`, completion report upload, invoice number, OTP widget | Same steps as the design hub. E4H's step pages reuse; E4H's `*_store.dart` files (Isar tables) are rewritten against `SolarInstallationDraft` |
| Machine report | `MachineFormPage`: one MDMS form (`assetMdmsRepository.machineFormSchema`) with photo/video fields, drafts in `installationCacheRepository` (`machine-draft`), OTP | New hub built from the solar hub pattern |
| Completion code | Kept (`_generate-otp` / `_validate-otp` / `_resend-otp`, local "Pending OTP approval" state) | Design's Invoice and Send step with `FieldCodeInput` (E4H dropped the code; we keep it) |
| Lists | 4 separate pages + Pending approval with local tabs (Pending OTP approval, Pending approval, Sync) | One Installations screen with 4 tabs; local unsent reports show as "Waiting to sync" in Assigned, as the design does |
| Home counts | 4 `_search` calls with `limit=0` | `_summary` once backend N2 lands |
| AMC | Ported from E4H, plus `AmcSystemStatusPage` and `AmcViewSchedulePage` (Excel export) | E4H A1–A3 port, plus two Livelihood-only screens |
| Missing today | Help, installation bookmarks, filters, bulk download, resume card | Port from E4H; APIs listed in the backend doc |

## Reuse from E4H

| E4H piece | Reuse | Work for Livelihood |
| --- | --- | --- |
| `packages/field_ui` (7.8k lines, 31 tests) | Copy whole | Palette swap in `colors.dart`, add `secondary*` and `blue50/600`; audit the 71 direct `primary500/600` uses (header, side menu, pickers, toast, video card → `secondary500`); `borderAccent` → `primary200`; `successSoft` → `primary25` |
| field_ui `FieldInstallationCard` | Extend | Add multi-asset `tabs` / `stacked` layouts, asset pills, asset panel, Filled row on a white track |
| field_ui FilterPanel / list sheets | Copy | Add Asset category |
| `lib/features/shell` (splash, login, side menu, bottom nav, help, legal, MDMS gate) | Copy, rewire | Splash plays the SETU animation; login keeps Livelihood's consent + `im-services` login; `post_login` / `user_modules` map Livelihood roles |
| `lib/features/home` (home page, counts, resume store) | Copy, rewire | Counts from today's 4 calls until N2; resume card names centre + asset |
| `lib/features/installations` (list, bookmarks, download) | Copy, adapt | Centre grouping, asset filter, Livelihood tab statuses, local pending records |
| `lib/features/report` step pages (hub, unit step, scan, form step, form schema, photo step, document step, send step, send progress, file viewer, rejection, reviewer notes) | Copy pages, rewrite stores | `unit_store`, `form_store`, `photo_store`, `document_store`, `send_store` rewritten on `SolarInstallationDraft` / `installationDraftRepository` / `pendingSubmissionRepository` / `AssetSubmissionBloc` |
| `form_schema.dart` renderer (visibility conditions, validations, read-only) | Copy as is | Test on Livelihood BOM, machine and AMC schemas (`AMCFormSchema_definition_WITH_visibilityCondition.json` in this folder as fixture) |
| `lib/features/amc` (A1–A3) | Copy, adapt | Livelihood AMC repos are E4H ports, so mostly imports; add system status step and view schedule |
| `lib/features/auth/forgot_password_page.dart` | Not used | Forgot password dropped (`FieldCodeInput` comes with field_ui) |
| `lib/features/i18n/*_text.dart`, `tool/new_ui_keys.py` | Copy | `NEW_UI_` keys, Postman collection for upload |
| `lib/features/assessment`, `review_page.dart` (supervisor) | Not used | No such roles in Livelihood |

## Decisions

| Topic | Decision |
| --- | --- |
| Where | In `frontend/mobile-apk`, a copy of `mobile` at `3e552aeb6`, as E4H did; `mobile` stays untouched and keeps shipping until the switch-over. Work happens on branch `new-ui`. Decided 2026-12-17. |
| Shared UI | Local package `packages/field_ui`, copied from E4H at its X1 state. Pure UI: no bloc, no API, no app or client names. Fixes made in one app's copy are ported to the other by hand (note them in Status). |
| App wiring | `lib/features/<feature>/`: one page per screen mapping blocs/repositories to the field_ui screen (data in, callbacks out). |
| Data layer (phase 1) | Reused as is: `SolarInstallationDraft`, `installationDraftRepository`, `pendingSubmissionRepository`, `AssetSubmissionBloc`, `background_service.dart`, Isar caches, AMC repos. |
| Brand | SETU logos and app name through `FieldBrandScope` (`assets/images/brand/`). App name stays "Setu for Livelihood". |
| Theme | The DIGIT theme stays global until X1; new screens style themselves from field_ui. |
| Centre grouping | Server-side (backend N1). Until then: group the loaded pages on the phone by `facilityId`, marked `DUMMY-BACKEND` (counts are assets, a centre can split across pages). |
| Tabs | Assigned = `ASSIGNED_TO_FIELD_STAFF` + local unsent reports ("Waiting to sync" / "In progress" chips); Pending approval = `SUBMITTED_BY_FIELD_STAFF`; Rejected = `REJECTED_BY_QC_SPOC`; Approved = `APPROVED_BY_QC_SPOC`. Status belongs to each asset, never to the centre: each tab shows only the centre's assets in that tab (as the old lists do). Decided 2026-12-17. |
| Completion code | Kept, online only, one per asset as today. Decided 2026-12-17. |
| Machine report | Not in the design: a hub like the solar one, its steps taken from the machine MDMS form (one step per form page or section, one Photos step for the media fields, Invoice and Send). Replaced by a real design if one comes. |
| MDMS forms | The E4H renderer reads the same MDMS schemas (BOM, system parameters, machine, AMC). `digit_forms_engine` is not used by new screens. |
| Fonts | Poppins + Noto Sans Kannada (from field_ui). Telugu/Tamil wait for their files. Hindi is covered by Poppins. |
| APIs not built yet | Behind `kNewUiDummyBackend`, each dummy marked `// DUMMY-BACKEND:`, listed in `NEW_UI_DUMMY_BACKEND.md`. |
| Rejections | Section-level, from the latest comment's `sectionLabel` / `assetType` (no field flags, as E4H). |
| Texts | Old localisation keys where the old UI had the text; `NEW_UI_` keys only for new texts. No English fallback. |

## Backend asks

Backend is Livelihood's own: no E4H endpoints are ported or shared (decided 2026-12-17).
Shared with backend: **Livelihood new UI: backend API requirements**
(https://claude.ai/artifact/39iVhx4Hig32G1tPjBwy2j). In short:

| # | Ask | Blocks |
| --- | --- | --- |
| N1 | Installations list grouped by centre | P5 (dummy until then) |
| N2 | Home installation counts in one call | P4 counts (fallback exists) |
| N3 | Bulk download of approved reports | I9 |
| C1 | Asset type code, name, spec line, serial on each activity | P5 cards (guessed until then) |
| C2 | Search text, filters, sort on `_search` | P5 search / filters / sort |
| C3 | End user name + phone on the list | P5 card phone |

Dropped (2026-12-17): filter-options API (filter lists come from loaded
records, as E4H does today), forgot password (not built), lighter list reply,
invoice file (invoice number only, as today).

## Phase 1 – new UI

Tick a part when it is merged. Each part leaves the app building.
**Build** = Claude writing it; **Test** = your time on a phone, reporting and
re-checking fixes. Estimates use E4H's actuals (P0–P5 about 7 h, phase 1
about 30 h build); copying saves build time on screens, the store rewrites
and the multi-asset card add some back.

### Setup

- [x] **P0 Setup** (build 1.5 h · test 0.25 d) — done 2026-12-17 on branch `new-ui`
  - `packages/field_ui` copied from E4H; `pubspec.yaml` path dependency; `lib/features/new_ui_flags.dart` (`kNewUiDummyBackend`, `kShowProjectFilter`, `kStackedCentreCard`).
  - Flutter: the app stays on Flutter 3.22.2 (no AGP / Isar migration). field_ui's SDK floor lowered to `>=3.4.3` and its 6 `Color.withValues(alpha:)` calls changed to `withOpacity()`; field_ui analyze clean, its 33 tests pass. Moving to `withValues` comes back if the app ever upgrades Flutter.
  - Palette: `colors.dart` holds the Livelihood tokens: green `primary25…950`, teal `secondary25…950`, `blue50`/`blue600`; semantic tokens per the design README (`headerBg` = `secondary500` so the header and side menu are teal; `infoSurface`/`infoBorder` and `tooltipSurface` on the secondary ramp; `borderAccent` = `primary200`; `successSoft`/`successSurface` = `primary25`; `progressTrack` = `neutral100`; scrim `#1A1A1E66`; new `dueCardIcon` and `badgeSurface`/`badgeBorder`/`badgeIcon`).
  - Component audit done against the prototype's "Livelihood (SETU) palette rules": header tabs (teal), Due card icon disc, Home status info tone (blue), icon badges and step numbers (green 25 disc, teal icon), photo + tile, continue card border, outcome ring and timeline, info notice, language menu, date / month / wheel pickers (teal), help toll card, card borders, card icon buttons, filter category marker, splash wipe.
  - `NEW_UI_DUMMY_BACKEND.md`, `tool/new_ui_keys.py` (copied as is: still reads E4H-style `UiText` files; adapt in P4 once the i18n approach is set), this plan.
- [ ] **P1 Brand** (build 0.5 h · test 0.1 d)
  - SETU logos (white combo in the header at 32 px, coloured on white), `FieldBrandScope`, splash animation asset.

### Shell and Login

- [ ] **P4 Shell** (build 2 h · test 0.5 d)
  - Splash (SETU animation, "by SELCO Foundation"), login (Livelihood login call, consent checkbox kept), Home (Overview band with Due Installations / Due AMCs, Installation / AMC tabs by role, Needs your attention rows), side menu, bottom nav (Home, Installations, AMC), language switch, logout.
  - Replaces: welcome, login, role selection, home, installation report home.
  - Counts: today's 4 `_search` calls (assets) until N2. AMC counts: `visit/_search` with `isCountQuery: true`, one call per tile (final, per the AMC API contract); Delayed = `SCHEDULED` + `scheduledDateTo` before today.
- [ ] **L1 Help, Privacy, Terms** (build 1 h · test 0.25 d)
  - E4H `help_page`; content source to confirm. Toll-free number and videos "coming soon" until given.
  - Privacy / Terms: the same web pages as today (`privacyPolicyUrl`, `termsAndConditionsUrl` from env), shown in the new page frame instead of the old dialog.
- **Checkpoint**: both roles and each single role go splash → login → home; logout; language switch.

### Installations list

- [ ] **P5 Installations list** (build 3 h · test 1 d)
  - field_ui: multi-asset `FieldInstallationCard` (`tabs` default, `stacked` for 2–3 assets), asset pills, asset panel, Filled row; FilterPanel Asset category.
  - `lib/features/installations/`: one screen, 4 tabs, search, sort, filter sheet, centre bookmarks (new local store, keyed by `facilityId`), Bookmarked page, empty states, only the open tab loads its list.
  - Filter option lists built from the loaded records (no filter-options API).
  - Grouping by `facilityId` on the phone (`DUMMY-BACKEND` until N1). Asset name, spec and serial from `resolveMachineAssetName` and the asset caches (`DUMMY-BACKEND` until C1).
  - Card actions by asset status (design): Start Installation, Continue Installation, Open Report + Submit Now, View Summary (+ Download), Fix and resubmit. They open the old pages until I1–I8.
  - Local pending records (`pendingSubmissionRepository`): unsent → "Waiting to sync" in Assigned with Submit Now (runs `SyncLoadingRoute`'s job until I6); waiting for the code → "In progress" on the Invoice and Send step.
  - Replaces: new reports, pending approval, resubmission needed, approved reports pages.

### Solar report

- [ ] **I1 Report hub** (build 1.5 h · test 0.5 d)
  - `FieldReportHubScreen` for a solar asset: title centre name, subtitle asset name · place. Steps: Batteries, Inverter / PCU, Solar Panels, each BOM form in `draft.bomFormNames` (Luminaires, Load wiring, RMS, Solar system…), System Parameters, Photos, Invoice and Send.
  - Step state from `SolarInstallationDraft` (`submittedSections`, asset counts, form answers, media). On open runs the old summary's setup (draft load, MDMS, asset sync).
  - "Continue where you left" on Home: centre + asset, step N of 7, %.
  - Replaces: overall asset summary (as hub).
- [ ] **I2 Unit steps + scan** (build 2 h · test 1 d)
  - E4H `unit_step_page` + `scan_serial_page`; new `unit_store` writing `SolarAssetDraft` (count, warranty, brand/type options, per-unit serial + photo with location, group images and videos) through `installationDraftRepository`.
  - Replaces: asset count, select asset type, asset type detail, add new asset, media upload, asset summary, digit scanner page.
- [ ] **I3 BOM + System Parameters on the form renderer** (build 2 h · test 1 d)
  - E4H `form_step_page` + `form_schema`; new `form_store` on `dynamicFormAnswers` / `mergedBom` and the BOM repository (`bom/_search`, `_create`, `_update` stay in the submit job). Associated machine values (`associatedMachineValues`) kept.
  - Replaces: dynamic BOM form.
- [ ] **I4 Photos + completion report** (build 1.5 h · test 0.5 d)
  - E4H `photo_step_page` on `installationMedia` (MDMS photo groups, geotag, replace, viewer) and `document_step_page` for the Installation Completion Report upload; `file_viewer_page` for images, videos, PDFs.
  - Replaces: installation images, media viewer.
- [ ] **I5 Invoice and Send + completion code** (build 2 h · test 0.5 d)
  - Invoice number (no invoice file: the design's upload card is left out); "Finish the other steps first" check; completion code with `FieldCodeInput`: Send code → 4 boxes → Verify and send, Resend after the server's wait, wrong-code message, online only. Uses `OtpRepository` and the same `markOtpRequested` / `markOtpVerified` records, then the old submit job.
  - Replaces: summary footer, OTP widget, completion section.

### Machine report (not in the design)

- [ ] **I7 Machine report** (build 3 h · test 1 d)
  - Hub with the solar hub pattern: title centre name, subtitle machine name. Steps from `machineFormSchema`: one step per form page (or section) for the non-media fields on the form renderer, one Photos step for the media fields (photo and video slots), Invoice and Send (I5's screen).
  - Store on the `machine-draft` cache and `machineInstallationProgress` (same keys, so drafts on phones carry over); submit through `buildMachineSubmissionPayload` and the old job.
  - Replaces: machine form, machine report success.

### Results, rejections, summary, download

- [ ] **I6 Sending + results** (build 1.5 h · test 0.5 d)
  - E4H `send_progress_page` + field_ui `outcome.dart`: Sending (ring + 4-part timeline from `OperationProgress` stages), Sent (Back to reports / Next installation), Not sent (reason, Try again, Submit later), Waiting for network. Solar and machine.
  - Replaces: sync loading, data save success, submitted save success, machine report success, operation progress overlay.
- [ ] **I8 Rejected + fixes** (build 1.5 h · test 0.5 d)
  - Red "Rejected on <date>" banner, reviewer notes per step, flagged steps "Needs fix" from `sectionLabel` / `assetType` (BATTERY / INVERTER / PANEL → unit steps, installation image codes → Photos, BOM sections → their form, machine sections → their step, anything else → last step), Re-Submit when every flagged step is saved again. E4H `rejection.dart` + `FixTracker`, keyed per asset.
  - Replaces: resubmission mode of the overall summary and the machine form.
- [ ] **I9 View summary + Download** (build 2 h · test 0.5 d)
  - Read-only summary for Pending approval / Approved / waiting-to-sync assets (E4H `review_page` read-only part), solar and machine. Approved card Download saves and opens the asset's report PDF.
  - Download Reports from the Approved tab (date, project, district, asset), `DUMMY-BACKEND` until N3.
  - Replaces: read-only modes of the overall summary and machine form.

### AMC (not in the design beyond the Home counts)

- [ ] **A1 AMC list + schedule** (build 1.5 h · test 0.5 d)
  - E4H `amc_page`: tabs New AMC Report, Pending code, Pending approval, Rejected, Approved; search, sort, bookmarks (Livelihood AMC store), paging, offline notice. AMC exists only for SOLAR rows, so every AMC card is a solar system (no machine AMC). "Visit {visitNumber} of {totalVisits}"; place names from the visit (`state`, `district`, `block`), not split from codes.
  - View Schedule restyled (10 / 20 / 30 days, Excel export) on field_ui.
  - Replaces: AMC home, AMC report home, AMC inbox, AMC select facility, AMC view schedule.
- [ ] **A2 AMC visit report** (build 2.5 h · test 0.75 d)
  - AMC hub: System status (new step: "Is the end user using the system?", "Is the system functional?" for solar only, same save and queued send as `AmcSystemStatusPage`), AMC form on the renderer with visibility conditions, Images, Send for approval → end user code.
  - Follow the AMC API contract (16 Nov 2026): form keys exactly as `visitReport.responses.<key>`; one document type per photo, `AMC_VERIFICATION_PHOTO` required; final submit disabled before `submissionWindowOpensAt` ("Submission opens on {date}"), form fillable early; `AMC_PROGRAM_POC_EMAIL_NOT_CONFIGURED` → "Could not notify"; report PDF from `additionalDetails.reportPdf`. Form schema `common-masters.AMCFormSchema` on tenant `livelihood` (not loaded in MDMS yet).
  - Replaces: AMC system status, AMC dynamic form, AMC media upload, AMC OTP.
- [ ] **A3 AMC send + rework + drafts** (build 1 h · test 0.25 d)
  - E4H `amc_send_page`, rejected visits with reasons, Send again for failed sends, read-only summary, drafts.
  - Replaces: AMC draft, the view-only AMC pages.

### Switch-over

- [ ] **X1 Switch-over** (build 2 h · test 1 d)
  - New UI for every role; old pages, routes, old widgets and the global DIGIT theme removed; `MaterialApp` on `buildFieldTheme()`; tests for the new routes; full pass on a phone.

### Phase 1 totals

| Module | Build | Test |
| --- | --- | --- |
| Setup + brand (P0, P1) | 2 h | 0.35 d |
| Shell + help (P4, L1) | 3 h | 0.75 d |
| Installations list (P5) | 3 h | 1 d |
| Solar report (I1–I5) | 9 h | 3.5 d |
| Machine report (I7) | 3 h | 1 d |
| Results, rejections, summary, download (I6, I8, I9) | 5 h | 1.5 d |
| AMC (A1–A3) | 5 h | 1.5 d |
| Switch-over (X1) | 2 h | 1 d |
| **Total** | **about 32 h (4–5 working days)** | **about 10.5 days** |

Building the next part overlaps with testing the last one, so the calendar
follows testing: **about 2.5 weeks for phase 1**, plus waiting on N1 / C1
for the final centre cards.

## Phase 2 – replace the rest, step by step

Same order as E4H, planned in detail when phase 1 is nearly done; reuse
E4H's phase 2 work where it lands first.

| Step | Replace | With |
| --- | --- | --- |
| R1 | `flutter_dotenv` (`.env`) | `--dart-define-from-file` env files |
| R2 | freezed / json_serializable models | `dart_mappable`, one feature at a time |
| R3 | freezed bloc events and states | sealed classes, with R2 |
| R4 | Isar collections + in-memory drafts | drift, one feature at a time, moving unsent data already on phones |
| R5 | `background_service.dart` (tap to sync) | outbox queue + `workmanager` |
| R6 | `auto_route` | `go_router` |
| R7 | remaining DIGIT packages (`digit_ui_components`, `digit_forms_engine`, `digit_scanner`) | `field_ui`, `mobile_scanner`, `geolocator` |
| R8 | leftovers | clean-up, tests, release build |

## Open questions

- Home tiles and "N installations": centres or assets?
- Machine report hub: confirm the step split (form pages, Photos, Invoice and Send) with the designer.
- Does a machine report need the invoice number and the completion code, as solar does?
- Help: toll-free number, walkthrough videos, FAQ, and where the app reads them from.

## Status

Update this line at the end of each session.

- 2026-12-17: Design compared with the current app and with E4H; plan written; backend asks doc ready (to share after the design call). App copied to `frontend/mobile-apk` (as in E4H); P0 setup done there on branch `new-ui` (not committed). Next: P1 brand, then P4 shell. P5 (centre card) waits for the design call.
