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
| Texts | New-UI texts are `UiText` (key + design English) in `lib/features/i18n/`; all keys kept in `NEW_UI_LOCALISATION.md` and uploaded once at the end; English fallback until X1 removes it. Decided 2026-12-17. |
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
(https://claude.ai/artifact/HGafxs2sXxKJjzKDecaRrh, recreated 2026-12-21; the
first copy is no longer reachable). In short:

| # | Ask | Blocks |
| --- | --- | --- |
| N1 | Installations list grouped by centre (`totalCount` centres for paging, `assetTotal` for the line) | P5 (dummy until then) |
| N2 | Home installation counts in one call, assets | P4 counts (fallback exists) |
| N3 | District and block choices for the filter sheet, installations and AMC (`_filter-options`) | P5, A1 filters |
| C1 | Asset type code, name, spec line on each activity (spec from the BOM; solar: "(<total kWp>), <system type>") | P5 cards (guessed until then) |
| C2 | Search text, filters (asset, district, block, date), sort on `_search` | P5 search / filters / sort |
| C3 | End user name + phone on the list | P5 card phone |
| C4 | AMC `visit/_search`: sort by name and place, wider search text | A1 sort / search |

Dropped (2026-12-17 and 2026-12-21): forgot password, lighter list reply,
invoice file (invoice number only, as today), bulk download of approved
reports, Download on approved cards, Project filter (every list), Projects
tile on Home (on hold), serial no. on cards (only known after the report),
Help videos / FAQ content. Home and list counts are **assets**, not centres.

**Design is a reference (2026-12-21).** What the old app has is built in the
new style even when the design lacks it; what only the design has is not
built until the user decides (list it in Status).

## Rules from E4H's bugs

`../../../new-ui-bug-fixes.md` lists the bugs E4H hit while building its new UI (1–16) and from its testers' round of 17–18 Dec 2026 (17–36). These rules
apply them, and the same kinds of mistakes, to this app. "Bn" refers to that file. Each part
below names the rules it must follow; check them when the part is reviewed.

**Already done here**
- B1: `AutoRouteObserver` registered in `main.dart` (both routers), so `didPopNext` fires.
- B10: field_ui `FieldTabs` centres the selected tab (copied with its test).
- B14: the HTTP log cuts reply bodies over 8,000 characters (`LoggingInterceptor.capForLog`). Successful replies were already not printed.
- B13: old pages' `context.translate` shows the raw key when one is missing. The new UI keeps an English fallback on purpose until X1 (see R5), then removes it.
- B15: not an issue: the app and field_ui both run on `~/flutter` 3.22.2 (no FVM).

**R1 Navigation and back** (P4, I1–I9, A1–A3)
- Every "done" exit (after a send, a code, a result screen, phone Back on Sending / Sent / Not sent) rebuilds the stack: `replaceAll([Home, list])`. Never push a list on top of a report.
- Any page opened with a tab parameter gets `didUpdateWidget` to switch tab and reload.
- `PopScope(canPop: false)` never calls `maybePop()` from its own handler (endless loop, B3). Do the work, then `pop()`, or set `canPop` from state. Back stays blocked only while something is really sending.
- Guard buttons that open Sending (or any screen that starts work) against a double tap.
- Back from a step saves without waiting for location; use the last known location.
- Hub rows that need earlier steps show Locked, and say what is still open.

**R2 Tabs and counts** (P4 Home counts, P5, A1)
- Write the tab-pinning test **before** building the tabs: each new tab uses exactly the old app's statuses and loader (`FacilityReportModeStatuses` in `lib/utils/workflow_status.dart`: New = `ASSIGNED_TO_FIELD_STAFF`, Pending = `SUBMITTED_BY_FIELD_STAFF`, Rejected = `REJECTED_BY_QC_SPOC`, Approved = `APPROVED_BY_QC_SPOC`), and unsent phone records stay where the old list page puts them (`installation_report_list_pages.dart`, `PendingSubmissionState`). Home counts read the same lists.
- Livelihood risk: status is per **asset**, so one centre can be in two tabs at once. The test must also pin that a centre card shows only the assets in that tab's statuses, and that counts say whether they count centres or assets (backend open question 1).
- Same for AMC: tabs and counts come from the old AMC pages' lists; AMC rows exist only for SOLAR assets.

**R3 Lists and loading** (P5, A1, I9)
- On open, load the list of the visible tab only; other tabs get counts (`limit=0` or N2 summary) and load when opened. Show a spinner, not "empty", while a tab is waiting (B7).
- Every paged loader checks "is this reply still current?" (request counter) **before** changing any state, including `offset`, `hasMore`, `total`, `fromCache` and `loadingMore` (B6). `reload()` resets `loadingMore`; `loadMore` is refused while a tab still needs its first load.
- Measure the list reply size early (B5: about 240 KB a record in E4H). If it is large, raise it with backend before building on it.
- Filter / district choices show what is cached first, then replace with the server list; a server failure keeps what is shown (B8).

**R4 Errors** (all parts)
- "No connection" and "server refused" are always separate messages (B9).
- Compare error keys after cleaning (`errorMessageKey(...)`); stored messages can start with "Exception: " (B11).
- A failure that cannot be retried (facility or asset no longer assigned) offers only "Back to reports", never Try again / Send later.
- When a number or call fails, read the logged response before changing code: 400 "No static resource" = not deployed, 401 = role-action mapping missing (B16). Every new-API screen has a fallback or a clear "–" plus a dummy switch.

**R5 Texts** (all parts)
- Before building a screen, list the old page's texts and how it shows them (key or direct text), and reuse those keys and the old order of steps (B12). Don't copy design wording over an old key.
- English fallback until X1 (decided 2026-12-17): every new-UI text is a `UiText` shown with `context.ui`, which shows the server text, or the design English while the key is not on the server yet (`kNewUiTextFallback` in `lib/features/i18n/ui_text.dart`). Never call `context.translate` directly in new-UI screens, or the text gets no fallback and never reaches the key file. X1 removes the fallback, so missing keys then show as keys (E4H bug 13).
- All keys in one file: `python3 tool/new_ui_keys.py` writes `NEW_UI_LOCALISATION.md` (new `NEW_UI_` keys to upload, and the old keys the new UI reuses, to check) and the Postman upload collection. Run it after adding texts; everything is uploaded at once at the end.


**Tester round (17–36), checked 2026-12-18**
- Done here: B17 password eye shows "eye-off" while visible (field_ui `FieldIcons.eyeOff`); B19 Log in stays enabled and a tap shows "Enter your user ID" / "Enter your password", button `sm`, consent box has a screen-reader label (field_ui `FieldCheckbox.semanticLabel`); B20 notification permission asked after login (`navigateAfterLogin`), not at start; B18 the login audit call was already not awaited, and login now re-checks it is still signed in before going Home; B33 (L16) AMC "New" chip green.
- Not an issue here: B21 the launcher icon is already the SETU mark.
- Kept as old: B19 (L4) the wrong-password text stays the old page's key (R5).
- The rest are for parts not built yet: R6–R9 below.

**R6 Report steps and saving** (I1–I5, I7, A2)
- "Saved on this phone as you type" needs a draft store written while typing (debounced), applied on open, cleared on Save; the hub shows a step with a draft as In progress (B22).
- Progress counts only fields the user can edit; form progress uses required fields only when most visible fields are required, else the share filled; a step not saved yet shows the draft count, then the MDMS minimum (B23).
- A value that comes back from the server in another format (warranty `5` vs MDMS `P5Y`) is matched on its meaning, on load and when applying a draft (B24).
- Read-only summaries build at once and fetch files a few at a time in the background (B25). Photo rows read "Photo 1"; counts singular / plural; no step title repeated as a card heading (B26).

**R7 MDMS forms** (I3, I7, A2)
- Until MDMS says it, infer from key and label, in one tested place: phone (10 digits, starts 6–9), quantity (digits only, "(Set)" shown as unit), dates (no future date unless next / due / expiry / valid / schedule / planned) (B27).
- Join consecutive questions with the same section name into one card; tidy titles (spaces around hyphens, doubled spaces); split "Heading: 1. Item" titles (B28). Report bad MDMS data, don't hide it.
- Never disable a submit button to show "required": validate on tap. Every toggle icon needs both states; every checkbox or switch whose text is a separate widget gets a `semanticLabel` (B17, B19).

**R8 Rejections and documents** (I5, I8, I9, A3)
- Map reviewer comments to steps by exact types; completion-report comments go to the last step, not to Photos (B29). Check a real `comments` array from Livelihood's reviewer.
- Before adding a new gate (e.g. "fix every flagged step"), read the old page's rule for special sites (B30).
- Match document types exactly, never with `contains` (the server's generated `INSTALLATION_REPORT_BOM` must not show as an upload) (B31).
- Other documents: no file-count limit; the 5 MB per-file check stays (B36).

**R9 Lists, cards and texts** (P5, I9, A1b)
- Solar card text is system type and capacity ("Solar PV · 3.5 kWp", custom capacity when `CUSTOM`), falling back to the design name (B32). Show readable names, never raw codes; Home row labels in sentence case (B33).
- Never await analytics or audit calls on the way to the next screen (B18).
- Sort and filters on the phone cover only the loaded pages until the backend sorts and filters (B35): say so in the PR, and keep it behind `DUMMY-BACKEND`.


**R10 From E4H bugs 37–52** (added 2026-12-22)
- Busy flags: never clear a busy flag only when a new bloc state arrives (Bloc drops equal states). Emit a loading state first, or give the page its own bloc (#18).
- App-wide blocs: every result state names the record it is for; screens wait for their own record (#6a).
- Sort before paging with one comparator; reload when the sort key changes; offline, filter and sort every saved card (#37–39).
- Page by what the server sent, not by what the list shows: lists that add the phone's own records page with the server's item count (#6b).
- Camera: "how many may be picked" is separate from "how many shots" (#40).
- One progress source: lists, cards and Home show what the hub shows (#48).
- Share a download that is still running; never reuse a finished one for a reload (#5).
- Request keys: check them against the server's criteria class before faking a call. The AMC server criteria already have `districts`, `blocks` and `delayed` (#49, #52): the AMC District / Block filter may not need N3 for the query itself, only for the choices.
- Offline banner says the list may be partial; portrait lock if the user agrees (#50).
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
- [x] **P1 Brand** (build 0.5 h · test 0.1 d) — done 2026-12-17
  - `assets/images/brand/`: `setu-white-primary-combo-1.svg` (header, 32 px), `setu-white-primary.svg` (side menu 64 px, login 40 px), `setu-colored-primary-combo-2.svg` (stacked, on white), `login-hero.webp` (same photo as E4H and the prototype).
  - Splash animation: `setu-splash.webp`, made from the design's `SETU_Logo_Animation.gif` (3 MB, 720 px, loops forever): cropped to the design's 110×165 box, 330×495 px, animated WebP that plays once and stays on the full logo (725 KB).
  - field_ui: `FieldBrand.splashAnimation` / `splashAnimationLength`. With an animation the splash plays it with no grow-in and no wipe, "Powered by SELCO" fades in at 3.0 s over 0.4 s (SELCO in primary-500), the next screen comes at 3.9 s (pass `duration: 3900 ms`), as in the prototype. Test added.
  - App: `lib/features/brand/app_brand.dart` (`appBrand`), both `MaterialApp.router`s wrap the app in `FieldBrandScope` (old pages ignore it; the DIGIT theme stays until P4). `flutter_svg` added. `test/app_brand_test.dart` checks every brand file is bundled and the splash runs.
  - Left for P4: the splash's "Powered by" text goes through `i18.common.poweredBy` (`COMMON_POWERED_BY`, already exists) when the splash page is built. The launcher icon is unchanged (the design gives no app-icon export; ask the designer).
  - The design's Logos README lists 14 files; only 3 SVGs and the GIF are in the folder. Enough for Phase 1; the illustrated (secondary) logos are not used yet.

### Shell and Login

- [ ] **P4 Shell** (build 2 h · test 0.5 d) Rules: R1, R2 (Home counts), R4, R5.
  - Splash (SETU animation, "by SELCO Foundation"), login (Livelihood login call, consent checkbox kept), Home (Overview band with Due Installations / Due AMCs, Installation / AMC tabs by role, Needs your attention rows), side menu, bottom nav (Home, Installations, AMC), language switch, logout.
  - Replaces: welcome, login, role selection, home, installation report home.
  - Counts: today's 4 `_search` calls (assets) until N2. AMC counts: `visit/_search` with `isCountQuery: true`, one call per tile (final, per the AMC API contract); Delayed = `SCHEDULED` + `scheduledDateTo` before today.
  - Built in three steps:
    - [x] **P4a Splash + login** — done 2026-12-17. `lib/features/shell/`: `splash_page.dart` (first screen; saved session → home, else login), `login_page.dart`, `app_languages.dart`. Old Welcome / Login stay registered (X1 removes them); logout and session expiry now open the new login.
      - Login keeps the old rules: consent until accepted once, Remember me decides whether the phone's password manager saves the login (field_ui `FieldLoginScreen.autofillOnDispose`), trimmed user ID and password. No Forgot password (no API). The Help link appears with L1.
      - R4: wrong user ID / password shows under the fields; no connection / server errors keep the snackbar.
      - Language switch on the login photo (hidden with fewer than 2 languages); the app now starts in the saved language (`main.dart`; before, it reset to the first language on every start).
      - Texts: `UiText` in `lib/features/i18n/` (E4H's approach, so `tool/new_ui_keys.py` works); old keys reused: `LOGIN_USER_ID`, `LOGIN_PASSWORD`, `LOGIN_TITLE`, `LOGIN_REMEMBER_ME`, `COMMON_REQUIRED_MESSAGE`, `COMMON_LOADING`, `COMMON_POWERED_BY`, consent keys. 7 `NEW_UI_` keys (`NEW_UI_LOCALISATION.md`).
      - Tests: the old Welcome/login tests in `app_test.dart` / `amc_test.dart` now drive the splash and the new login (same rules); new tests for error placement.
    - [x] **P4b Home + side menu** — done 2026-12-17. `lib/features/home/` (`home_page.dart`, `home_counts.dart`), `lib/features/shell/` (`side_menu.dart`, `user_modules.dart`).
      - After login (and the old drawer's Home) every user lands on the new Home: no role selection, no separate AMC home (`utils/post_login_navigation.dart`). Installation and AMC tabs only when the user has both roles. The user type the old screens read follows the open tab.
      - Installation numbers: the old `ActivityFacilityCountsBloc` (same status lists and phone-saved reports as the old lists), refreshed on open and on return. AMC numbers: `fetchAmcCounts`, through the same repository call each old AMC list uses (30-day window and "delayed" applied on the phone, as the lists do), stale replies ignored; "–" when unreadable. Both pinned by `test/features/home_statuses_test.dart`. Due Installations = Assigned; Due AMCs = the New AMC Report count.
      - Projects and Bookmarked rows are left out until their data exists (Projects needs N2; installation bookmarks come with P5).
      - Rows, Due cards and View all open the **old** lists and hubs until P5 / A1 (old AMC lists open on their first tab). The first AMC tap loads the AMC form once per session (the old AMC home's gate), with a loading box, a toast on failure, and a double-tap guard. Installation masters still load behind the old Home's gate.
      - Side menu (design): Help (shows "Coming soon" until L1), Privacy, Terms (old policy pages until L1), user name, Log out with the confirm dialog. The old drawer's profile QR code is not in the design: confirm at the design call.
      - The authenticated wrapper shows the old app bar and drawer only on old pages (route names not starting with `Field`).
      - Not on Home yet: "Continue where you left" (needs the resume store from I1); the old Home's "sync pending" warning card (the design has none; unsent reports are counted under Pending approval, and sending moves to I6).
    - [x] **P4c Bottom nav and wiring** — done 2026-12-17. `lib/features/shell/bottom_nav.dart`: `appBottomNav(context, tab)` for every new page (null tab for Help, Privacy, Terms), plus `openInstallations` / `openAmc`, which Home's rows use too.
      - Tabs: Home, Installations (wrench), AMC (gears). A tab the user has no role for is hidden; one role gives two wide pills (design). Icon-only, labels for screen readers.
      - Installations and AMC open the **old** hubs (same as Home's "View all") until P5 / A1; then they open the new lists. The AMC tab goes through the same first-tap form load as Home's AMC rows. Back returns to Home, which reloads its numbers.
      - Old pages keep the old app bar and drawer and have no bar.
      - Already done in P4a/P4b: post-login goes to the new Home, logout dialog. Language stays in the header (the design's menu has no language row).

- [x] **L1 Help, Privacy, Terms** — done 2026-12-17. `lib/features/shell/`: `info_frame.dart`, `help_page.dart`, `legal_page.dart`; texts in `lib/features/i18n/help_text.dart`.
  - Shared frame: signed in, the header has the menu and the bottom bar shows (no tab lit); from login (guest), only the logo and language button. Routes registered in both the signed-in and the signed-out trees.
  - Help: the design's three cards. The toll-free number (`kHelpTollFreeNumber`) and the videos are "coming soon": the design's number and videos are samples. FAQ text is the design's: confirm it at the design call (some answers describe new-UI steps not built yet: bookmarks, Needs fix, Download on Approved).
  - Privacy / Terms: the same web pages as today (`PRIVACY_POLICY_URL`, `TERMS_AND_CONDITIONS_URL`), now a page in the new frame, with a spinner, and a "try again" state when the page fails to load. The design's sample policy text is not used.
  - Opened from: login consent links, login "Trouble logging in? Visit the Help Section", side menu. Old pages (old drawer, old login) keep the old dialog until X1.
- **Checkpoint**: both roles and each single role go splash → login → home; logout; language switch.

### Installations list

- [x] **P5 Installations list**: done 2026-12-22. New: `lib/features/installations/` (`installations_page.dart` route `FieldInstallationsRoute`, `installations_data.dart`, `installation_item.dart`, `installation_actions.dart`), texts `lib/features/i18n/installations_text.dart`, field_ui `FieldCentreCard` + `FieldAssetPanel` (in `installation_card.dart`). Tests: `test/features/installations_test.dart` (7); the login / bottom-bar tests in `test/amc_test.dart` now land here.
  - Tabs = the four old pages, in Home's order: Assigned (new reports), Pending Approval, Resubmission Needed, Approved, on the same workflow statuses and repository call. Only the open tab loads; the other counts come from Home's counts bloc. Replies are checked against the newest request (R3).
  - One card per centre (stacked layout from the user's screenshot), collapsed shows "N assets", expanded shows one panel per asset: name, spec line, status chip, details (State, Start Date on Assigned = `scheduledAt` else `activatedAt` (E4H's rule), Submission Date elsewhere), Filled bar for started reports, actions.
  - Actions by status open the **old** pages (old logic, `openAssetReport`) until I1–I9: New → Start; In progress → Resume; Waiting for code / Waiting to sync → Open Report (+ Sync, which runs the old Sync page); Pending / Approved → View Summary; Rejected → View Details. Double taps open once.
  - The phone's own reports (`pendingSubmissionRepository`) sit at the top of **Pending Approval**, as on the old Pending page and in Home's counts (the design puts them in Assigned; flagged). A record already on the server shows once.
  - Search goes to the server (centre name, as today) and filters the phone's records; sort Newest / Oldest (the old options). District / Block filter: choices built from the loaded records and every page read when a filter is on (`DUMMY-BACKEND` until N3 / C2).
  - `DUMMY-BACKEND`: grouping on the phone (N1), spec line from the BOM (`machine_1_make` + capacity; solar system type) (C1), filter choices (N3), filtering on the phone (C2), no end user phone (C3).
  - Not built (design / E4H only, flagged in `DESIGN_VS_OLD_UI.md`): installation bookmarks and the Bookmarked page, Asset and Date filters, Name / Place sorts, the design's tab layout for multi-asset cards, "Fix and resubmit" (old: View Details).
  - Home rows, Due card, View all and the bottom bar's Installations tab open this list. The old list pages are no longer opened from the new UI (X1 removes them).

### Solar report

- [x] **I1 Report hub**: done 2026-12-22 (with I5). New: `lib/features/report/solar_report_hub_page.dart` (route `FieldSolarReportRoute`), `solar_report_data.dart`, texts `lib/features/i18n/solar_text.dart`. Tests: "report hub" group in `test/features/solar_report_test.dart`.
  - Steps in the old summary's order: one per unit type (Batteries, Inverter/PCUs, Panels: old `ASSET_COUNT_*` keys; their old labels were untranslated), each BOM form in `draft.bomFormNames` (old button labels; Associated Machines view only, with the old "unavailable" message and a reload), Installation Images, Invoice and Send.
  - Unit step: a sheet asks the count (the old row's stepper), then the **old** detail pages; a complete unit type opens its old summary. Form and image steps open the **old** pages. Their exits (BOM form save, the old "Saved" page's Next) now come back to the hub (`backToSolarHub`) instead of pushing a second old summary; without the hub they behave as before.
  - States: unit done = `completeFor`, in progress once counted; forms done once their section is saved (only the two tracked forms, as before); photos done = `installationImagesComplete`. Invoice and Send is locked until the old `_canSubmit` holds; tapping it says which steps are open (R1). Stale dropdown answers and missing BOM configuration show as notices (old summary texts).
  - On open: the old summary's resync (`hydrateSolar`). Double taps open a step once.
  - Opens for new reports and reports waiting for their code; rejected (I8) and read-only (I9) reports keep the old summary.
  - Not built yet: "Continue where you left" on Home (needs a resume store; design / E4H only, flagged).
- [x] **I2 Unit steps**: done 2026-12-22. New: `lib/features/report/solar_unit_page.dart` (route `FieldSolarUnitRoute`). Tests: unit tests in the "report hub" group of `test/features/solar_report_test.dart`.
  - One page per unit type in place of the old chain (count → details → units → media → summary → "Saved"): how many (stepper), warranty start (today) / make / capacity (read-only, from the BOM), warranty duration (MDMS options; a stale answer says "Select an available option"), battery type for batteries (applies to every unit), each unit's serial (scanned) and supporting photo, then the group photos (required) and videos (optional).
  - Same draft fields, document types, ids (a removed supporting photo's id is reused by the next one), locations and caching as the old pages; progress steps recorded as before.
  - Save checks on tap (R7): missing fields are marked and listed; when complete it saves and returns to the hub ("<unit> saved."). The hub now applies BOM-derived values only after a BOM form (as the old summary did).
  - Scanning still opens the **old** scanner page (with its manual entry and gallery scan); the new scan screen is left for later (design / E4H only).
  - Replaces: asset count, select asset type, asset type detail, add new asset, media upload, asset summary (old pages stay registered until X1; I9 may reuse the read-only summary).
- [x] **I3 BOM + System Parameters on the form renderer** (solar part): done 2026-12-22. New: `lib/features/report/solar_form_page.dart` (route `FieldSolarFormRoute`), `lib/features/report/form_schema.dart` (copied from E4H: reads the transformed MDMS form; Livelihood changes: recording time as a time field, only `integer` fields stored as numbers). Tests: "BOM form" group in `test/features/solar_report_test.dart`.
  - Every BOM form the hub lists opens here; all its pages show as cards on one screen (the old page went page by page). Values start from the merged BOM and the form's saved answers, plus the read-only unit defaults (old `_defaultsFor`); hidden fields are kept and saved, not drawn. Associated Machines shows read-only from its own values.
  - Saved as before: into `dynamicFormAnswers[form]` and `mergedBom`, on the phone; System Parameters and Solar System also mark their section saved (old last page). Back keeps what was typed (old `_back` / pop). A section that can't be saved says so (old message) and stays.
  - Checks on Save (R7): an answer no longer among the MDMS options ("Select an available option", shown at once, as the old validator did), required / rule / mobile checks from the schema (the live BOM forms have none). The hub applies BOM-derived values after the form, as before.
  - [x] **I3b AMC form on the renderer** — done 2026-12-22. The renderer is now shared: `lib/features/report/form_page.dart` (`FieldFormView`: load / save / leave callbacks); the solar BOM forms and the AMC visit form both use it. `lib/features/amc/amc_form_page.dart` (route `FieldAmcFormRoute`) replaces the old multi-page `AmcDynamicFormPage`: all five pages as cards on one screen, conditional fields by the site's battery and system type (same expressions), the `format: custom` readings as their own field kinds (`decimal`: digits with one decimal point, kept as text; `photo`: one photo, kept as its path or filestore id, as the old reading fields did). Loaded and saved exactly as before (schema lookup, `buildInitialAmcValues`, form document + key/value map), so the hub's progress, the photo step and the sender see the same data. Read-only for Pending approval / Approved. Tests: "AMC form" group in `test/features/amc_report_test.dart`.
  - Replaces: dynamic BOM form (old page stays registered until X1).
- [x] **I4 Photos + completion report**: done 2026-12-22. New: `lib/features/report/solar_photos_page.dart` (route `FieldSolarPhotosRoute`). Tests: "installation images" group in `test/features/solar_report_test.dart`. The completion report upload went into Invoice and Send (I5), where the old summary had it.
  - Installation Images from the same MDMS list and bloc as the old page (system type + solution; loading, error with Retry), one card per photo with the old description and "Required: n images" line; photos taken or picked with the shared report photo picker, stored with the old document type, id prefix, index, location and cache keys.
  - Save checks the required counts (R7, the missing ones listed) and marks the installation-images section saved, as the old Submit did; then back to the hub. Tapping a photo opens the viewer.
  - Replaces: installation images (old page stays registered until X1).
- [x] **I5 Invoice and Send + completion code**: done 2026-12-22. New: `lib/features/report/solar_send_page.dart` (route `FieldSolarSendRoute`). Tests: "invoice and send" group in `test/features/solar_report_test.dart`.
  - The old summary's bottom card as its own page: Installation Completion Report files (optional, PDF or image, same document type / id / location / caching as before), Manufacturer Invoice Number, end user code (Request OTP → field + Verify + Resend OTP; same `OtpRepository`, `markOtpRequested` / `markOtpVerified` records), Submit and Save Draft (old: the report waits under Pending approval; the old "Saved" page's Next returns to the hub).
  - Verifying the code sends the report at once (old behaviour); Submit sends it again after a failure; both through the old submit job and `AssetSubmissionBloc`. Validated on tap (R7): empty or wrong code shows under the field; Submit before verifying says so. Double taps start once.
  - Still old until I6: the progress overlay and the "Submitted" page.
  - Differences from the design: the code is one number field (old: free length) instead of 4 boxes, until the code length is confirmed; no invoice file upload (dropped).

### Machine report (not in the design)

- [x] **I7 Machine report** — done 2026-12-22. `lib/features/report/machine_report_page.dart` (route `FieldMachineReportRoute`), shared code card `lib/features/report/report_code_card.dart` (also used by I5 now), texts `lib/features/i18n/machine_text.dart`. Tests: `test/features/machine_report_test.dart`.
  - One page, like the old form (the old form was one page, so no hub): the MDMS machine form's fields in two cards (details; photos and videos), the end user code card, Submit and Save Draft. Opens for new machine reports and ones waiting for their code; rejected (I8) and read-only (I9) ones keep the old form.
  - Same `machine-draft` cache and keys, same BOM seeding (capacity never from the BOM), same document ids reused on replace, `machineInstallationProgress` for completeness, sent through `buildMachineSubmissionPayload` and the old job.
  - Validated on tap (R7): Submit, Save Draft and Request code mark the missing fields and list them. The old form greyed the buttons out instead.
  - Save Draft: "Data Saved Successfully" message and back to the list, in place of the old success page. Sent: `FieldReportSentRoute` (same as solar).
  - Replaces: machine form (new reports), machine report success.

### Results, rejections, summary, download

- [x] **I6 Sending + results** — done 2026-12-22 (solar, machine and bulk Sync). New: `lib/features/report/send_result.dart` (`FieldSendingView`, route `FieldReportSentRoute`). Tests: "sending and result" group in `test/features/solar_report_test.dart`.
  - Sending covers Invoice and Send (old overlay's job): ring with the percentage, the current stage (old stage labels), back held. Failure: "Submission failed", the old message for the failed stage, the server's reason, "Your progress has been saved. Please try again.", Back / Retry (old onRetry).
  - Sent: "Submitted Successfully" with Back to New Reports (Home → Installations on Assigned) and Home, both fresh; phone back = Back to New Reports. The old success page sent the new UI to the **old** lists (bug-fix item 1a); this fixes it for solar reports.
  - Save Draft: a "Data Saved Successfully" message and back to the hub, in place of the old "Saved" page.
  - Bulk Sync: `FieldSyncPage` (route `FieldSyncRoute`) replaces the old sync page: sends every waiting report, ring + stage + "x of y reports completed", back held, returns to the list when done. With nothing waiting it now goes back at once (the old page stayed open forever).
- [x] **I8 Rejected + fixes** — done 2026-12-22. Rejected solar reports open the new hub, rejected machine reports the new machine page. Shared widgets `lib/features/report/report_reasons.dart` (`ReportRejectedBanner`, `ReportReasons`, `ReportDocuments`). Tests: "rejected report" group in `test/features/solar_report_test.dart`, last test in `test/features/machine_report_test.dart`.
  - Built as the old app does it (design is reference only): "Rejected on <date>" note; the reviewer's reasons where the old summary put them: per unit type on its step (and at the top of the unit page), installation photo reasons on the Photos step and on each photo, the rest at the top. Every step stays editable; the send button says Resubmit. Machine: all reasons and the report documents at the top, fields brought back from the asset registry (old `_loadDraft`), Resubmit.
  - A code from an earlier attempt of a rejected report is dropped with its queued payload and job (old `_restorePendingState`), now in the shared code card.
  - Not built (E4H/design only, in `DESIGN_VS_OLD_UI.md`): "Needs fix" step states, the fix tracker and Re-Submit only after every flagged step is saved again; field-level fixes.
  - The new file viewer now opens PDFs and videos too (old image / video / PDF viewers), so machine videos, completion reports and report documents open.
  - Replaces: resubmission mode of the overall summary and the machine form.
- [x] **I9 View summary** — done 2026-12-22. Sent reports (Pending approval, Approved, sent but waiting on this phone) open the same new pages read-only: the solar hub (every step "View", no send step, report documents on top; unit pages, BOM forms and photos view-only with Back) and the machine page (`readOnly`: server's data, not the phone copy, as the old form; fields and photos view-only, report documents, Back; no code or send). Tests: "sent report (view only)" group in `test/features/solar_report_test.dart`, last test in `test/features/machine_report_test.dart`.
  - The new UI no longer opens the old overall summary, the old machine form or their success pages.
  - No Download button and no Download Reports (dropped 2026-12-21).

### AMC (not in the design beyond the Home counts)

- [x] **A1a AMC list** — done 2026-12-18 (A1 split in two: list now, View Schedule restyle as A1b). `lib/features/amc/`: `amc_page.dart`, `amc_data.dart`, `amc_item.dart`, `amc_actions.dart`, `amc_bookmarks.dart`; texts in `lib/features/i18n/amc_text.dart`. Tests: `test/features/amc_list_test.dart` (tab pinning, card status, loader), AMC list group in `test/amc_test.dart`.
  - Tabs New AMC Report, Pending code, Pending approval, Rejected, Approved, on the same statuses and repository call as the old lists and Home's rows (pinned with Home's lists). Only the open tab loads its list; the others are counted (one record each). Every reply is checked against the newest request first.
  - Search (end user name or phone, as the server searches), sort sheet with the old options: Newest, Oldest, Bookmarked, and Delayed on New AMC Report only, plus "Default order" in place of the old Clear button. Bookmarks use the old phone store (adding needs network, as before).
  - Cards: name, place, chip (New / Delayed / In progress on New AMC Report; the tab's status elsewhere), AMC number, the old date label per tab, state. Actions open the **old** screens, setting the same blocs the old lists set: Start / Continue → System status (Submit for Approval → code page, off while a failed send waits, as before); Pending code → code page; Pending approval, Rejected, Approved → System status with the old origins.
  - Changes from the old lists: the list reloads on return from a report (two old lists did not); an offline notice when the phone's copy is shown; a Delayed chip; Start / Continue are translatable (old: untranslated English).
  - Home's AMC rows, Due AMCs, Delayed (opens New AMC Report on Delayed), View all and the bottom bar's AMC tab open this list on their tab. The old AMC home, report home, select facility, draft and inbox pages are no longer opened from the new UI (X1 removes them).
  - View Schedule had its only entry on the old AMC home, which Home replaced in P4b: the list now has a calendar button opening the old View Schedule page until A1b.
- [x] **A1b View Schedule** — done 2026-12-18. `lib/features/amc/amc_schedule_page.dart`, opened from the AMC list's calendar button. Tests: "new screen" group in `test/amc_test.dart` (the old page's four tests, plus Download → Saved → Open).
  - Same data and rules as the old page: 10 / 20 / 30 days (30 first), not-started visits due from today, the phone's copy with a notice when offline, a fresh server read on every open and period change (stale replies dropped), the same Excel file and name. Old `AMC_SCHEDULE_*` keys.
  - Changes: cards on field_ui (end user, "Due <date>" chip, phone, state, district, block, date); the period choice is a tab row; "Saved to …" is a box with Open / Close instead of a snackbar; Download shows only when there is something to download (old: a disabled button); pull to refresh.
  - Replaces: AMC view schedule (old page stays registered until X1).
- [x] **A2 AMC visit report**: done 2026-12-22. New: `lib/features/amc/amc_report_hub_page.dart` (hub), `amc_status_page.dart`, `amc_photos_page.dart`, `amc_report_data.dart`; shared `lib/features/report/report_photo.dart`, `file_viewer_page.dart` (route `FieldFileViewerRoute`), `lib/features/i18n/report_text.dart`. Tests: `test/features/amc_report_test.dart` (11) and the AMC list's Start test in `test/amc_test.dart`.
  - Hub steps: System Status → AMC Form (locked until status is saved) → Verification Photograph → Submit for Approval (locked until the three are done; after a failed send it stays open so the visit can be sent again, as on the old photo page). Start, Continue and the rework origins on the AMC list open the hub; read-only origins (Pending approval, Approved) show every step as View with no send.
  - System status: same questions, save and queued POC send as `AmcSystemStatusPage` ("Is the system functional?" for solar only); validated on tap (R7).
  - AMC form: still the **old** `AmcDynamicFormPage` (`common-masters.AMCReportFormSchema`), opened from the hub with `returnToHub: true`, so its last page goes back to the hub instead of the old photo page. It moves onto the new form renderer with I3, which needs the same renderer.
  - Photos: same cache and filestore flow as `AmcMediaUploadPage`, at least one photo required, location saved with them (waits 10 s, then saves without and warns). A rework starts from the server's photos.
  - Send: from the hub, through the old `ScheduleVisitSubmitBloc` (same background send). Double taps are blocked until the code screen closes; a failure shows a message and the failed-send notice. The code step is still the **old** `AmcOtpPage` until A3.
  - Rework: the rejection note and the reviewer's reasons (one per line) on the hub.
  - Also fixed: `backToAmcHome` now returns to Home → AMC list in the new UI (it went to the old AMC home).
  - Not built (not in the old app; flag to the user): "Submission opens on {date}" before `submissionWindowOpensAt` (the old app only hides visits outside the window, as A1a does), and the report PDF from `additionalDetails.reportPdf`.
  - Texts: the old pages' keys are reused (`AMC_SYSTEM_STATUS_*`, `AMC_MEDIA_UPLOAD_*`, `COMMON_YES/NO`, `CORE_COMMON_IS_REQUIRED`, `CORE_COMMON_COULD_NOT_FETCH_LOCATION`, `INSTALLATION_REPORT_REJECTION_REASONS`, `MACHINE_FORM_*` picker texts); hub, step and viewer texts are new `NEW_UI_*` keys. All are listed in NEW_UI_LOCALISATION.md. The English fallbacks of the reused keys were written from the old pages' usage, not from the server: check them at X1.
  - Replaces: AMC system status, AMC media upload (the old pages stay registered until X1). Still old: AMC dynamic form (→ I3), AMC OTP (→ A3).
- [x] **A3 AMC send + rework + drafts**: done 2026-12-22. New: `lib/features/amc/amc_code_page.dart` (route `FieldAmcCodeRoute`). Tests: "end user code" group in `test/features/amc_report_test.dart` (8).
  - End user code (old `AmcOtpPage`, same `AmcOtpBloc`): who the code went to (end user name, phone as XXXXXX + last 4), 4 boxes, Resend, the no-network note, Submit. Validated on tap (R7); a wrong code shows under the boxes; other errors as a toast (offline and server-unreachable stay separate, R4). Double taps send once.
  - Opened right after a send from the hub, from the list's Pending code card, and from an In progress card's Submit for Approval (as the old lists did).
  - Done: the old message (approved / sent for review / verified), then Home → AMC list on Approved or Pending approval (R1). Back: to the list when opened from it; after a send, Home → AMC list on Pending code, never back to the sent report.
  - Rework (reasons on the hub), Send again after a failed send (the hub's Submit), the read-only report (hub in View mode) and the old draft lists (Pending code / Pending approval tabs, A1a) were done in A1a and A2.
  - English fallbacks of the reused AMC keys now come from the Livelihood prod localisation collection (`postman/livelihood_prod_remember_me_amc_localization…`), A2's included.
  - Not built (only in the design / E4H, not in the old app; flag to the user): the "Report sent" result screen with a timeline and "Next visit"; "Save and Get Code Later" (Back does the same: the visit waits under Pending code); a 30-second wait before Resend.
  - Replaces: AMC OTP, AMC draft (old pages stay registered until X1). The only old AMC page the new UI still opens is the AMC dynamic form (→ I3).

### Switch-over

- [ ] **X1 Switch-over** (build 2 h · test 1 d)
  - Localisation: upload `NEW_UI_LOCALISATION.md` (Postman collection) to every environment, check its reused old keys exist there, then remove the fallback: drop `kNewUiTextFallback` and the `FALLBACK-L10N` branch in `context.ui` (`lib/features/i18n/ui_text.dart`), and `AppLocalizations.lookupCached` if nothing else uses it. Update `test/features/ui_text_test.dart` to expect the raw key.
  - New UI for every role; old pages, routes, old widgets and the global DIGIT theme removed; `MaterialApp` on `buildFieldTheme()`; tests for the new routes; full pass on a phone.
  - **Prepared 2026-12-22, not run** (waits for the key upload and a phone pass; deleting the old pages also deletes uncommitted work in them, so commit first). Checked: no new-UI page opens an old route any more except the two below.
    - Keep (the new UI still uses them): `AndroidCameraCaptureRoute` (`utils/photo_capture.dart`, every "Take photo"), `DigitScannerRoute` (serial scan, `openDigitScanner`). Both are old-styled full-screen camera pages: restyle or keep as they are (decide at X1).
    - Remove (34 routes, their pages in `lib/pages/` and `lib/pages/amc/`, and the old widgets only they use): AddNewAsset, AmcDraft, AmcDynamicForm, AmcHome, AmcInbox, AmcMediaUpload, AmcOtp, AmcReportHome, AmcSelectFacility, AmcSystemStatus, AmcViewSchedule, ApprovedReports, AssetCount, AssetSummary, AssetTypeDetail, DataSaveSuccess, DynamicBomForm, Home, ImageViewer, InstallationImages, InstallationReportHome, Login, MachineForm, MachineReportSuccess, MediaUpload, NewReportFacilities, OverallAssetSummary, PdfViewer, PendingApproval, ResubmissionNeeded, RoleSelection, SelectAssetType, SubmittedSaveSuccess, SyncLoading, VideoViewer, Welcome.
    - Also: `backToAmcHome` in `utils/amc/amc_utils.dart` (only old pages call it); old-page tests in `test/amc_test.dart`, `test/app_test.dart` and the page-level tests of the other `test/*.dart` files (their model/repository tests stay); `digit_forms_engine` once nothing imports it.
    - Order: commit → upload keys → phone pass → remove fallback (`kNewUiTextFallback`, `FALLBACK-L10N`) → remove the list above → `MaterialApp` on `buildFieldTheme()` → suite + analyzer + phone pass again.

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

- Machine report hub: confirm the step split (form pages, Photos, Invoice and Send) with the designer.
- Does a machine report need the invoice number and the completion code, as solar does?
- Card Start Date: E4H uses `scheduledAt`, else `activatedAt` (suggested, not confirmed).

## Status

Update this line at the end of each session.

- 2026-12-17: Design compared with the current app and with E4H; plan written; backend asks doc ready (to share after the design call). App copied to `frontend/mobile-apk` (as in E4H); P0 setup and P1 brand done there; E4H bug list turned into rules R1–R5 (route observer and log cap already added) on branch `new-ui` (not committed). P4a (splash + login), P4b (Home + side menu), P4c (bottom bar), L1 (Help, Privacy, Terms) and A1a (AMC list) and A1b (View Schedule) done; E4H tester round (bugs 17–36) checked: login fixes applied, the rest are rules R6–R9. Next: P5 (centre card, after the design call) or A2 (AMC visit report). P5 (centre card) waits for the design call.
- 2026-12-21/22: API doc rebuilt (N1–N3, C1–C4) after the user's decisions (assets not centres; no Project filter, Projects tile, serial or downloads; District/Block filters on both lists; spec line kept). A2 (AMC visit report) and A3 (end user code) done; AMC Phase 1 is complete except its form, which moves to the new renderer with I3. Stopped before I1: the I-parts are opened from P5's cards and replace the old summary together (I1 hub + I5 Invoice and Send), so they start after the design call settles P5. AMC District / Block filters also wait (with P5's filter sheet, N3 and `districts` / `blocks` in the visit search criteria). E4H bug list checked (`E4H_BUG_AUDIT.md`); fixes half done and paused, resume from `BUG_FIX_PROGRESS.md` after P5 and I1–I9. Design vs old app vs E4H list for the user: `DESIGN_VS_OLD_UI.md`. Run order set by the user (2026-12-22): P5 → I1–I9 → X1 (switch-over, tested) → then the paused bug fixes in `BUG_FIX_PROGRESS.md`. Design-only items are still flagged, not built.
- 2026-12-22 (overnight run): P5 (Installations list), I1 (solar hub), I5 (Invoice and Send), I2 (unit pages), I3 (solar BOM forms on the new renderer), I4 (Installation Images) and I6 (solar sending + result) done; full suite, field_ui tests and analyzer (52, unchanged) pass after each. Not committed. Then I7 (machine report) and the rest of I6 (bulk Sync) done; suite +454, analyzer 52. Then I8, I9 and I3b done (suite +463, field_ui +34, analyzer 52). X1 prepared, not run (see X1). Bug fixes resumed: 1a, 6b, 5, 48 (card), 9 (test) done (suite +467); R10 added. Left: 48 (count), 50 and 46 (need the user).
