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

- [ ] **P5 Installations list** (build 3 h · test 1 d) Rules: R1, R2, R3, R4.
  - field_ui: multi-asset `FieldInstallationCard` (`tabs` default, `stacked` for 2–3 assets), asset pills, asset panel, Filled row; FilterPanel Asset category.
  - `lib/features/installations/`: one screen, 4 tabs, search, sort, filter sheet, centre bookmarks (new local store, keyed by `facilityId`), Bookmarked page, empty states, only the open tab loads its list.
  - Filter option lists built from the loaded records (no filter-options API).
  - Grouping by `facilityId` on the phone (`DUMMY-BACKEND` until N1). Asset name, spec and serial from `resolveMachineAssetName` and the asset caches (`DUMMY-BACKEND` until C1).
  - Card actions by asset status (design): Start Installation, Continue Installation, Open Report + Submit Now, View Summary (+ Download), Fix and resubmit. They open the old pages until I1–I8.
  - Local pending records (`pendingSubmissionRepository`): unsent → "Waiting to sync" in Assigned with Submit Now (runs `SyncLoadingRoute`'s job until I6); waiting for the code → "In progress" on the Invoice and Send step.
  - Replaces: new reports, pending approval, resubmission needed, approved reports pages.

### Solar report

- [ ] **I1 Report hub** (build 1.5 h · test 0.5 d) Rules: R1 (locked rows, back saves), R5.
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
- [ ] **I5 Invoice and Send + completion code** (build 2 h · test 0.5 d) Rules: R1 (no maybePop loop, double tap), R4.
  - Invoice number (no invoice file: the design's upload card is left out); "Finish the other steps first" check; completion code with `FieldCodeInput`: Send code → 4 boxes → Verify and send, Resend after the server's wait, wrong-code message, online only. Uses `OtpRepository` and the same `markOtpRequested` / `markOtpVerified` records, then the old submit job.
  - Replaces: summary footer, OTP widget, completion section.

### Machine report (not in the design)

- [ ] **I7 Machine report** (build 3 h · test 1 d)
  - Hub with the solar hub pattern: title centre name, subtitle machine name. Steps from `machineFormSchema`: one step per form page (or section) for the non-media fields on the form renderer, one Photos step for the media fields (photo and video slots), Invoice and Send (I5's screen).
  - Store on the `machine-draft` cache and `machineInstallationProgress` (same keys, so drafts on phones carry over); submit through `buildMachineSubmissionPayload` and the old job.
  - Replaces: machine form, machine report success.

### Results, rejections, summary, download

- [ ] **I6 Sending + results** (build 1.5 h · test 0.5 d) Rules: R1 (fresh exits), R4 (non-retryable failures).
  - E4H `send_progress_page` + field_ui `outcome.dart`: Sending (ring + 4-part timeline from `OperationProgress` stages), Sent (Back to reports / Next installation), Not sent (reason, Try again, Submit later), Waiting for network. Solar and machine.
  - Replaces: sync loading, data save success, submitted save success, machine report success, operation progress overlay.
- [ ] **I8 Rejected + fixes** (build 1.5 h · test 0.5 d)
  - Red "Rejected on <date>" banner, reviewer notes per step, flagged steps "Needs fix" from `sectionLabel` / `assetType` (BATTERY / INVERTER / PANEL → unit steps, installation image codes → Photos, BOM sections → their form, machine sections → their step, anything else → last step), Re-Submit when every flagged step is saved again. E4H `rejection.dart` + `FixTracker`, keyed per asset.
  - Replaces: resubmission mode of the overall summary and the machine form.
- [ ] **I9 View summary + Download** (build 2 h · test 0.5 d) Rules: R3 (cached choices first), R4.
  - Read-only summary for Pending approval / Approved / waiting-to-sync assets (E4H `review_page` read-only part), solar and machine. Approved card Download saves and opens the asset's report PDF.
  - Download Reports from the Approved tab (date, project, district, asset), `DUMMY-BACKEND` until N3.
  - Replaces: read-only modes of the overall summary and machine form.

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
- [ ] **A2 AMC visit report** (build 2.5 h · test 0.75 d)
  - AMC hub: System status (new step: "Is the end user using the system?", "Is the system functional?" for solar only, same save and queued send as `AmcSystemStatusPage`), AMC form on the renderer with visibility conditions, Images, Send for approval → end user code.
  - Follow the AMC API contract (16 Nov 2026): form keys exactly as `visitReport.responses.<key>`; one document type per photo, `AMC_VERIFICATION_PHOTO` required; final submit disabled before `submissionWindowOpensAt` ("Submission opens on {date}"), form fillable early; `AMC_PROGRAM_POC_EMAIL_NOT_CONFIGURED` → "Could not notify"; report PDF from `additionalDetails.reportPdf`. Form schema `common-masters.AMCFormSchema` on tenant `livelihood` (not loaded in MDMS yet).
  - Replaces: AMC system status, AMC dynamic form, AMC media upload, AMC OTP.
- [ ] **A3 AMC send + rework + drafts** (build 1 h · test 0.25 d) Rules: R1 (code page back), R4.
  - E4H `amc_send_page`, rejected visits with reasons, Send again for failed sends, read-only summary, drafts.
  - Replaces: AMC draft, the view-only AMC pages.

### Switch-over

- [ ] **X1 Switch-over** (build 2 h · test 1 d)
  - Localisation: upload `NEW_UI_LOCALISATION.md` (Postman collection) to every environment, check its reused old keys exist there, then remove the fallback: drop `kNewUiTextFallback` and the `FALLBACK-L10N` branch in `context.ui` (`lib/features/i18n/ui_text.dart`), and `AppLocalizations.lookupCached` if nothing else uses it. Update `test/features/ui_text_test.dart` to expect the raw key.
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

- 2026-12-17: Design compared with the current app and with E4H; plan written; backend asks doc ready (to share after the design call). App copied to `frontend/mobile-apk` (as in E4H); P0 setup and P1 brand done there; E4H bug list turned into rules R1–R5 (route observer and log cap already added) on branch `new-ui` (not committed). P4a (splash + login), P4b (Home + side menu), P4c (bottom bar), L1 (Help, Privacy, Terms) and A1a (AMC list) and A1b (View Schedule) done; E4H tester round (bugs 17–36) checked: login fixes applied, the rest are rules R6–R9. Next: P5 (centre card, after the design call) or A2 (AMC visit report). P5 (centre card) waits for the design call.
