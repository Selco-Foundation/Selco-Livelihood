# Livelihood design vs old Livelihood app vs E4H: feature inventory

Date: 2026-12-22. Read-only check; no repo file changed.

## Sources and short names

| Short name | Path |
| --- | --- |
| design | `/tmp/claude-1001/s/081092978903/scratchpad/design/proto2.js` (Livelihood prototype source, images stripped). `:N` = line number |
| LH-old | `Saura_eMitra/Selco-Livelihood/mobile/lib/` (old Livelihood app) |
| E4H-old | `Saura_eMitra/E4H_Digital_Platform/mobile/lib/` (old E4H app) |
| E4H-new | `Saura_eMitra/E4H_Digital_Platform/frontend/mobile-apk/lib/features/` (E4H new UI) and its `packages/field_ui` |
| E4H-proto | `Saura_eMitra/E4H-Design/E4H/E4H-Prototype-final.html` |

What the design covers: splash, login, home (Installation / AMC tabs), side menu, logout dialog, language menu,
bottom nav, Installations list (4 tabs, search, sort, filter, multi-asset cards), Bookmarked, solar report hub
with 7 steps (Batteries, Inverter/PCU, Solar Panels, Bill of Material, System Parameters, Photos, Invoice and Send),
scan, camera, sending / sent / not sent, rejected fix mode, view-only summary, Download Reports, Help, Privacy, Terms.
**No AMC screens** ("AMC visits aren't part of this prototype yet", design:175; AMC buttons show "Coming soon",
design:1431) and **no machine report** (machine assets open the same solar 7-step hub).

How to read Category A: the Livelihood design is the E4H prototype re-skinned, so almost everything not in
old Livelihood came from E4H. It is split in two:
- **A1**: built in an E4H app (old or new UI). A working reference implementation exists.
- **A2**: only in the E4H design prototype; E4H never built it either (or dropped it). Same origin, but no code to copy.

Items the user already decided are listed with **already decided: ...**.

---

## 1) Category A: in the design and in E4H, not in old Livelihood

### A1. Built in E4H (old app and/or new UI)

| Screen | Feature | Evidence | Note |
| --- | --- | --- | --- |
| Splash | Animated splash, "Powered by SELCO" | design:653; E4H-new `shell/splash_page.dart`. LH-old has no splash (route `/` opens Welcome, `router/app_router.dart`) | SETU animation itself is Livelihood brand (cosmetic) |
| Login | "Trouble logging in? Visit the Help Section" link | design:683; E4H-new `i18n/shell_text.dart` (`NEW_UI_LOGIN_HELP_PREFIX`). LH-old login has no help link (`pages/login_page.dart`) | Help content is dropped (below), so the link has little to open |
| Login | Language button on the login hero | design:670; E4H-new `shell_text.dart` `changeLanguage`. LH-old has no language picker (languages taken from MDMS config, last one auto-selected, `main.dart:211-230`) | |
| Login | Inline "Enter your user ID / password", "Wrong user ID or password", button disabled until both filled, "Logging in" spinner | design:664-684; E4H-new `shell_text.dart` | LH-old shows generic login error variants (no network, timeout, server) as messages, see section 3 |
| Login | Forgot password link | design:557 ("Forget Password?" in text table); E4H-old `pages/forgot_password.dart`, E4H-new `auth/forgot_password_page.dart` | **already decided: forgot password not built** |
| App bar (all screens) | Language menu (English / Hindi) with tick on current | design:86, 1397; E4H-new `shell/app_languages.dart`, `shell_text.dart` | LH-old: no language switch UI |
| Side menu | Help Section entry, user avatar + name, logout icon | design:1350-1356; E4H-new `shell/side_menu.dart` | LH-old drawer: Home, Privacy, Terms, Logout, profile with QR + phone (`widgets/navigation/drawer.dart:64-104`) |
| Logout | "Log out?" confirmation ("Reports you haven't sent stay saved on this phone…") | design:1358; E4H-new `shell_text.dart` `logoutTitle`. LH-old logs out at once (`drawer.dart:47-48`) | |
| Bottom nav | Home / Installations / AMC visits bar (2 items for single-role users) | design:629-633; E4H-new `shell/bottom_nav.dart` | LH-old has no bottom nav |
| Home | "Welcome back" band with **Due Installations** and **Due AMCs** count cards | design:703-707; E4H-new `home/home_page.dart:470`, `shell_text.dart` `dueInstallations` / `dueAmcs` | LH-old home: Installation report tile, Sync pending tile, My reports counts (`pages/home_page.dart`) |
| Home | **"Continue where you left"** resume card (step N of 7, %, Continue) | design:708-711; E4H-new `home/resume_store.dart`, `home_page.dart:164` | Livelihood design names the asset (see B) |
| Home | Installation / AMC tabs (role-aware; single role = no tabs) | design:712-715, 698-699; E4H-new home (role aware, NEW_UI_PLAN P4) | Replaces LH-old role selection page (`pages/role_selection.dart`) |
| Home | "Needs your attention" rows + "View all" | design:717-719, 687-695; E4H-new `shell_text.dart` | Installation rows Assigned/Approved/Pending/Rejected match LH-old counts; AMC rows Assigned/Delayed/Pending approval/Pending code/Rejected/Approved match LH-old AMC lists |
| Home | **Bookmarked** row | design:692; E4H-new `home_page.dart:394` | |
| Home | **Projects** row | design:692 | **already decided: Projects tile on Home on hold** |
| Installations | One screen with 4 swipeable tabs (Assigned / Approved / Pending approval / Rejected), "N installations" count | design:779, 794-807, 1406; E4H-new `installations/installations_page.dart` | LH-old: 4 separate pages (`pages/installation_report_list_pages.dart`) |
| Installations | Sort sheet with **End user name A–Z** and **Place** options | design:1363-1368; E4H-new `installations_text.dart` `sortName`, `sortPlace` | LH-old sort: submission date newest/oldest only (`widgets/facility_search_sort_card.dart:43-59`) |
| Installations | **Filter sheet** (categories, search inside a category, count badge, "clear all filters", "Show reports" enabled only on change) | design:88-93, 1370-1380; E4H-new `installations_text.dart` (`NEW_UI_FILTER_*`) | LH-old lists have no filter |
| Installations | Filter: District, Block | design:91-92; E4H-new filter | **already decided: District + Block filters kept (Installations and AMC)** |
| Installations | Filter: **Date** (Last 7 days / 30 days / 3 months) | design:93; E4H-new `installations_text.dart` `last7/last30/last3m` | Not decided yet |
| Installations | Filter: Project | design:89 | **already decided: Project filter dropped everywhere** |
| Installations | Empty states "No installations here", "No installations match" + "Clear search and filters" | design:803; E4H-new `installations_text.dart` | LH-old: "No reports found" text only |
| Installations card | **Collapsible card** (expand / collapse chevron) | design:733-734; E4H-new field_ui installation card | LH-old cards always open (`widgets/facility_report_card.dart`) |
| Installations card | **Bookmark** toggle + toast "Bookmarked. This report now opens and submits with no network." | design:733, 1440; E4H-old keys `INSTALLATION_BOOKMARKS_*` (`utils/i18_key_constants.dart`); E4H-new `installations/installation_bookmarks.dart` | LH-old has bookmarks for AMC only (`repositories/amc/amc_bookmark_repo.dart`) |
| Bookmarked | Bookmarked page with Installation / AMC tabs and hint text | design:809-816; E4H-new `installations/bookmarked_page.dart` | AMC tab is "Coming soon" in the design |
| Installations card | "Waiting to sync" chip in Assigned with **Open Report + Submit Now** | design:727, 135 (`STAT`); E4H-new `installations_text.dart` `statusSync`, `submitNow` | LH-old has the same local records, but in a "Sync" area of Pending approval with one bulk **Sync** button (`installation_report_list_pages.dart:148-154`) |
| Installations card | Red rejection reason line on the card | design:736; E4H-new `packages/field_ui/.../installation_card.dart:65` | LH-old shows reasons only inside the report (`widgets/workflow_rejection_reasons.dart`) |
| Installations card | Download on approved card + "Download" on Approved tab | design:724, 801, 1463 | **already decided: no download of approved reports / bulk Download Reports** |
| Download Reports | Download Reports page (date, project, district) and "Download Completed" | design:846-860; E4H-new `installations/download_reports_page.dart` (hidden by `kNewUiDownloadReports`) | **already decided: dropped** |
| Help | Help Section: CRM toll-free, walkthrough videos, FAQ accordion | design:826-844; E4H-new `shell/help_page.dart`. LH-old Help button only shows "not connected" snackbar (`pages/home_page.dart:18-24, 47`) | **already decided: Help content (videos/FAQ/toll-free) dropped** |
| Report hub | Hub layout: "Saved on this phone as you type. Do the steps in any order.", "N of 7 steps done" bar, step rows with chips Done / In progress / Not started / Locked / Needs fix | design:1110-1118; E4H-new `report/report_hub_page.dart`, `report_text.dart` | Restyle of LH-old `pages/overall_asset_summary.dart` (sections + Save as draft) |
| Report hub | **Invoice and Send locked** until other steps done; tap → "Attention: Finish the other steps first. Still open: …" | design:1171, 1209; E4H-new `report_text.dart` `stillOpen` | LH-old blocks submit with missing-requirements text (`overall_asset_summary.dart` `solar-missing-requirements`) |
| Unit steps | "Save and next" jumps to the next unfinished step; toast "<step> saved." | design:1239-1242; E4H-new `report/unit_step_page.dart` | |
| Unit steps | "Filled for you" read-only values (warranty start date, make, capacity) | design:1036-1040, 1077; E4H-new `report_text.dart` `filledForYou` | LH-old asset flow has these as fields (`pages/asset_flow_pages.dart`) |
| Scan | Full-screen scan: "Hold steady…", "Barcode found", **Scan again / Use number** | design:1180-1187; E4H-new `report/scan_serial_page.dart` | LH-old scanner: `pages/digit_scanner_page.dart` (no confirm step) |
| Photos / camera | Multi-shot camera: "Next photo", "n/need" counter, "Use photos", Retake | design:1188-1195; E4H-new `report/report_photo.dart:24-31` (shots in a row) | LH-old camera takes one photo per tap (`pages/android_camera_capture_page.dart`) |
| Photos | Tile grid per group with "Needs N" / "Done", replace and delete on a tile | design:1150-1156; E4H-new `report/photo_step_page.dart` | LH-old `installation_images` page from MDMS groups |
| Invoice and Send | Manufacturer invoice **file** upload | design:1160; E4H-new `report/send_step_page.dart` | **already decided: invoice file dropped, invoice number kept** |
| Invoice and Send | Completion code: 4 boxes, "Send code", **"Resend code in 30s" countdown**, "That code doesn't match" | design:1158-1168, 1245-1246; E4H-new AMC `amc/amc_code_page.dart:28` (`kAmcResendWait = 30`) | Code itself is LH-old (`widgets/otp_verification_widget.dart`), which has **no** resend wait |
| Sending | Ring % + 4-part timeline (Report details, Photos "Photo n of 17", Invoice, Final check) | design:1321-1334; E4H-new `report/send_progress_page.dart` | Restyle of LH-old `pages/sync_loading.dart` stages |
| Sending | **"Save and send later"** (leave while it keeps sending) | design:1334, 1451; E4H-new `report_text.dart` `sendLater` | |
| Sent | "Report sent" timeline + centre info card, **Back to reports / Next installation** | design:1336-1341, 1452-1453; E4H-new `report_text.dart` `nextInstallation` | LH-old success page: Home / Back to new reports (`pages/submitted_save_success.dart`) |
| Not sent | "Report not sent" + **Submit later / Try again** | design:1342-1346; E4H-new `report_text.dart` | LH-old: retry on sync failure (`SYNC_LOADING_PROGRESS_SAVED_RETRY`) |
| Rejected (hub) | "Rejected on <date>" banner + reason, **Needs fix** steps, "All fixes done" note, "Resubmit for approval" disabled with "Fix N more steps to resubmit" | design:1114-1117; E4H-new `report/rejection.dart`, `report_text.dart` | LH-old: rejection reasons list with section label + Resubmit (`widgets/workflow_rejection_reasons.dart`, `overall_asset_summary.dart:555, 770`) |
| Privacy / Terms | In-app legal pages (numbered sections card) | design:862-888; E4H-new `shell/legal_page.dart` (MDMS + localisation) | LH-old opens a policy URL in a webview dialog (`widgets/privacy_policy/policy_webview_dialog.dart`) |
| Cosmetic group | Toasts, date picker with year view and future dates blocked, time picker sheet (hour/min/AM-PM), custom dropdowns, swipe between list tabs | design:1093, 1381-1393, 1406-1419; E4H-new field_ui `DatePicker`, `TimePicker`, `Toast` | |

### A2. Only in the E4H design prototype (never built in E4H)

| Screen | Feature | Evidence | Note |
| --- | --- | --- | --- |
| Rejected (step pages) | **Field-level reviewer notes** ("Reviewer: Doesn't match the label…") under the exact field / photo group; flagged unit cards open automatically | design:1050-1053, 1055-1060, 1126; E4H-proto has "Reviewer:". E4H-new is section-level only (NEW_UI_PLAN I6: "no field flags or field locking (backend C2 dropped)") | Livelihood plan already decided section-level (NEW_UI_PLAN Decisions "Rejections") |
| Rejected (step pages) | **Only flagged fields editable**, rest locked; Save returns to hub | design:1300-1308 | Needs field flags from backend |
| Rejected (send) | **Resubmit only the fixes**: "Resubmitting report — Only your fixes are being sent", timeline per fixed step "N fixes · Waiting", "Report resubmitted", "Fixes not sent" | design:906-908, 1331, 1337-1338, 1343 | E4H-new resends the whole report through the normal send screens |
| Sending / Not sent | **Sends on its own when back online** ("If you choose Submit later, it sends on its own when you're back online"); "Save and send later" also bookmarks the report | design:1343, 1451 | Neither app auto-sends installation reports: LH-old needs the Sync button; E4H-new uses a Home "Reports not sent / Send now" prompt (NEW_UI_PLAN I5: "No automatic resend exists in the old app") |
| Report hub / steps | **View-only lock note** "This report is approved. It's now view only." / "…waiting for approval. It's view only…"; all inputs disabled | design:1272-1286 | The read-only summary itself is LH-old ("View Summary", `facility_report_card.dart:93`) |
| View summary | Invoice card shows completion code with a "Verified" tag | design:1296 | Minor |
| Language | Toast "Language set to <language>." after switching | design:510, 1428 | Cosmetic |

---

## 2) Category B: new in the Livelihood design (neither old Livelihood nor E4H, incl. E4H prototype)

| Screen | Feature | Evidence | Note |
| --- | --- | --- | --- |
| Installations card | **Centre card with several assets** (one card = centre; Solar System, Roti Machine, Atta Kneader, Chakki Machine under it) | design:66-73 (data), 721-757; absent in E4H-proto (`atabs`, `acount` 0 hits). LH-old: one activity facility = one asset card (`widgets/facility_report_card.dart`) | Needs backend N1 (group by centre); plan has phone-side grouping as dummy |
| Installations card | **Tabs layout**: asset pills, one panel per selected asset | design:721-741 (`layout:'tabs'`) | |
| Installations card | **Stacked layout**: one panel per asset (2–3 assets) | design:742-757 | |
| Installations card | Collapsed card shows **"N assets"** | design:740, 756 | |
| Installations card | Per-asset status chip, State, Start Date ("-" while New), Filled %, and own actions (Start / Continue / Open Report + Submit Now / Fix and resubmit / View Summary) | design:723-739, 744-750 | Status per asset; each tab shows only that tab's assets (plan decision) |
| Installations card | Per-asset **Serial No.** row | design:739 | **already decided: no serial number on cards** |
| Installations card | Per-asset **spec line** ("(3.5 kW), AC offgrid", "RM-200, 1 HP") | design:67, 751 | **already decided: spec line under the asset name kept** (backend C1) |
| Installations card | **End user phone** on expanded card | design:737, 755; not in E4H-proto (`mphone` 0 hits) or E4H field_ui card | Backend C3 |
| Installations filter | **Asset** filter category (Solar system, Roti machine, Atta kneader, Chakki machine) | design:89 (`Asset:[…]`), 787; E4H-proto has no Asset filter | Backend C2 |
| Home / counts | Counts are assets (Due Installations counts centres in the prototype code, design:702) | design:687-692, 702 | **already decided: counts are assets** |
| Home | Resume card **names the asset**: "You were filling the Roti Machine report for Mundgod Centre" | design:709 | E4H resume says "a report for <name>" |
| Report hub | Hub title = **centre name**, subtitle = **asset name** · place | design:1113 | |
| Report hub | Machine assets open the solar 7-step hub (no machine steps designed) | design:1461 (`openReport` for any asset), 1010-1018 | Machine report needs its own hub (plan: built from the machine MDMS form) |
| Brand (cosmetic) | SETU logo animation splash, SETU logos, "Solar panels on a rooftop" login hero, green primary + teal chrome, blue Home status rows | design:2, 653-656, 667; Livelihood-Design-System README | Cosmetic, already in the plan |

---

## 3) Old Livelihood features with no design screen (must be built in the new style)

| Screen (old) | Feature | Evidence (LH-old) | Note |
| --- | --- | --- | --- |
| Welcome | Onboarding page before login: View facilities, Create reports, Save reports, Submit for approval, Edit reports + Proceed | `pages/welcome_page.dart:49-126` | Design goes splash → login. E4H-new left its Welcome unused (E4H NEW_UI_PLAN P4). Needs a user decision |
| Login | **Privacy / Terms consent checkbox** with links | `pages/login_page.dart:252-258`, `widgets/login_consent_checkbox.dart` | E4H-new kept it (shown until accepted once) |
| Login | Error variants: no network, no internet, connection failed, timeout, server error, missing user data, **access role required** | `utils/i18_key_constants.dart` `LOGIN_ERROR_*`, `LOGIN_ACCESS_ROLE_REQUIRED` | Design has only "Wrong user ID or password" |
| Login | Remember me | `widgets/login_remember_me_checkbox.dart` | In the design too (design:681); listed only because E4H-new removed it. Keep it |
| Side menu | Profile with **QR code of the user ID** and **mobile number**; Home entry; "Powered by DIGIT" footer | `widgets/navigation/drawer.dart:64-106` | Design menu shows avatar + name only |
| Role selection | Pick Installation or AMC work for users with both roles | `pages/role_selection.dart` | Design covers it with Home tabs; confirm no other use |
| Home | **Sync pending** tile + warning card "N reports not synced" | `pages/home_page.dart:72-78, 147-160` | Design has no unsent count on Home (only "Waiting to sync" chips). E4H-new has a "Reports not sent / Send now" prompt |
| Pending approval | **Pending OTP approval** list: reports saved on the phone, completion code still to verify | `installation_report_list_pages.dart:176-215`, `DRAFT_PENDING_OTP_APPROVAL` | Design has no installation "pending code" state (code is entered before sending). Needs a place (e.g. chip in Assigned) |
| Pending approval | **Bulk Sync** button (send all saved reports) + sync loading page with per-stage failure reasons (preparation, media, BOM, assets, asset verification, workflow, cleanup) | `installation_report_list_pages.dart:105-154`, `pages/sync_loading.dart`, `SYNC_LOADING_FAILURE_*` | Design has per-card Submit Now and a generic "Report not sent" |
| Lists / card | **Submission date** on sent cards (start date only for new); approved / rejected dates | `widgets/facility_report_card.dart:65-74`, `CORE_COMMON_SUBMISSION_DATE / APPROVED_DATE / REJECTED_DATE` | Design shows Start Date only |
| Lists / card | "Submit for approval" button on a new card (disabled until complete) | `facility_report_card.dart:211-215` | Design submits from the hub only; probably fine, confirm |
| Solar report | **Installation completion report** file upload (`INSTALLATION_COMPLETION_REPORT`) with instructions | `pages/overall_asset_summary.dart:630-720` | Not the invoice file; design has no slot. E4H-new put it under "Other documents" in Invoice and Send |
| Solar report | Several MDMS BOM forms per system (Solar system, RMS, Load wiring, Luminaries, System Functionality Parameters, …) | `overall_asset_summary.dart:175-200` (`bomFormNames`) | Design shows one fixed BOM step + one System Parameters step; hub must list as many form steps as the system has |
| Solar report | **View Associated Machines** (machines form attached to the solar report) | `overall_asset_summary.dart:188, 680-684`, `repositories/associated_machine_bom_repository.dart` | No design step |
| Unit steps | **Group photos and videos** of all batteries / inverters / panels | `pages/asset_flow_pages.dart` (`ASSET_FLOW_UPLOAD_IMAGES`, `ASSET_FLOW_UPLOAD_VIDEOS`), summary video check `overall_asset_summary.dart:276` | Design has one photo per unit only. E4H-new kept them ("Photos/Videos of all batteries") |
| Unit steps | Select asset type / "Add more assets" | `asset_flow_pages.dart` (`ASSET_FLOW_SELECT_ASSET_TYPE`, `ASSET_FLOW_ADD_MORE_ASSETS`) | Design has a count stepper per type; check that every MDMS type gets a step |
| Scanner | **Enter code manually** and **scan from gallery** inside the scanner; "scanner unavailable" | `pages/digit_scanner_page.dart` (`SCANNER_ENTER_MANUAL_CODE`, `SCANNER_UPLOAD_FROM_GALLERY`, `SCANNER_UNAVAILABLE`) | Design scanner has no manual / gallery option (field can be typed) |
| Media | Full-screen **image, video and PDF viewers** | `pages/media_viewer.dart`, routes `ImageViewer/VideoViewer/PdfViewer` | Design shows thumbnails only. E4H-new built `report/file_viewer_page.dart` |
| Media | Location captured with photos; camera / gallery / location permission prompts; "Could not fetch location" | `utils/app_permission_gateway.dart`, `MACHINE_FORM_*_PERMISSION_REQUIRED`, `CORE_COMMON_COULD_NOT_FETCH_LOCATION` | Behaviour, not drawn |
| Solar report | "Save as draft" button | `overall_asset_summary.dart:819` | Design autosaves ("Saved on this phone as you type"); fine if autosave is real |
| **Machine report** | Whole flow: MDMS machine form (PO number, machine serial, invoice number, capacity, warranty, electric board photo, raw material demo, photo with end user, video, trained end user), **training OTP + installation OTP**, save as draft, submit, success pages | `pages/machine_form.dart`, `widgets/machine_media_picker.dart`, `pages/machine_report_success_page.dart`, `pages/data_save_success.dart`, keys `MACHINE_FORM_*` | Not designed. Note the **two codes** (training and installation) |
| **AMC** home | AMC report, **Data sync**, **View schedule** entries | `pages/amc/amc_home.dart:49-61` | Design: AMC = Home counts only |
| AMC list | Visits list (AMC number, AMC date, status), search, sort, **Delayed** filter, bookmarks with "saved at", paging | `pages/amc/amc_select_facility.dart`, `widgets/amc/report_bookmarks.dart` | E4H-proto final has AMC screens (`amcs`, `ahub`, `a_form`, `a_pho`, `a_send`, `asched`) and E4H-new A1–A4 built them: usable design reference |
| AMC report | Report home, **System status** step (in use? functional? solar only; POC notified / queued / failed, syncs when online) | `pages/amc/amc_report_home.dart`, `pages/amc/amc_system_status.dart`, `utils/amc/amc_system_status_sync.dart` | Livelihood-only screen |
| AMC report | MDMS AMC form (NA note, photo required), media upload with **selfie / verification photo** | `pages/amc/amc_dynamic_form.dart`, `pages/amc/amc_media_upload.dart` | |
| AMC report | AMC OTP page: masked phone, resend, network warning, offline / server unreachable | `pages/amc/amc_otp.dart` | |
| AMC drafts / inbox | Pending OTP approval, Pending approval, Pending completion code approval, Rejected, Approved lists; rejection reasons | `pages/amc/amc_draft.dart`, `pages/amc/amc_inbox.dart`, `utils/amc/amc_rejection_reasons.dart` | Home rows in the design point here, but no screens |
| AMC schedule | **View schedule**: period (days), count, due, end user name, phone, scheduled date, machines, "machine not installed", **download as Excel** and open | `pages/amc/amc_view_schedule.dart`, `utils/amc/amc_schedule_export.dart` | Livelihood-only; E4H-proto has an `asched` screen to borrow from |
| App-wide | MDMS loading gate ("Loading app data", Retry), "Session expired", form schema missing / validation messages | `widgets/mdms/mdms_loading_gate.dart`, `COMMON_SESSION_EXPIRED`, `CORE_COMMON_*` | Not drawn; keep behaviour |

---

## 4) Unsure (could not verify) and why

| Screen | Item | Evidence | Why unsure |
| --- | --- | --- | --- |
| (none reachable) | Chat / voice answer mode ("Answer by voice", "Listening…", "Continue in Chat", "Review answers", "N questions left") | design:229-260 (text table only); same 1 hit in E4H-proto | Only in the translation table, no screen uses it in either prototype. Looks like a dropped idea; confirm it is not wanted |
| (none reachable) | CRM / other-product leftovers: "Ticket No.", "Raising a Ticket", "Tracking Progress", "Health centre", "Inkjet printer", "Simulate network loss (demo)" | design:251, 259, 581-590, 497 | Text-table leftovers from other products; not shown. Evidence of the copy mix-up |
| Terms of use | Terms text says "**E4H** is for SELCO technicians and partners…" | design:875 | E4H text inside the Livelihood design. Real Privacy / Terms text must come from Livelihood's own MDMS/URL (old app uses a URL) |
| Help / FAQ | FAQ answers describe Download and toll-free flows that are dropped | design:821-825 | Help content already dropped; flag if Help comes back |
| Home | "Projects" count is a fixed 2 | design:692 | Already on hold; data source unknown |
| Role picker | Prototype has an outside control for roles (installer / AMC / both) | design:1493-1500 | Could not see the HTML around it (images stripped); assumed to be a demo switch, not a screen |
| Languages | Design offers English + Hindi; text table also has Kannada, Telugu, Tamil | design:86, 99-452 | Which languages Livelihood ships comes from MDMS config, not the design |
| Photos / System parameters / BOM | Fixed lists in the design (17 photo groups, 5 BOM items, 3 parameter groups) | design:1021-1035 | LH-old reads them from MDMS; assumed the design lists are samples, not new requirements |
| Card "Submit Now" | Whether LH-old allowed sending a single saved report from its card | `installation_report_list_pages.dart:53-80` opens the record; bulk Sync only seen | Did not trace every action in the pending list |
