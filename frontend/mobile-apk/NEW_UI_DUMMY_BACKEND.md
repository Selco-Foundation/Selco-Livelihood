# New UI: dummy backend

While `kNewUiDummyBackend` (lib/features/new_ui_flags.dart) is true, the new UI fakes the
backend calls below. Each fake is marked `// DUMMY-BACKEND:` in code. Remove the row and the
fake once the real API is live. API details: NEW_UI_PLAN.md, "Backend asks".

| Ask | What is faked | Where | Status |
|---|---|---|---|
| N1 centre list (`activity/v1/activities/centre/_search`) | — | not started | waiting for backend |
| N2 summary counts (`activities/_summary`) | — | not started | waiting for backend |
| N3 report count / download (`installation-report/_count`, `_download`) | — | not started | waiting for backend |
| C1–C3 changes to `_search` | — | not started | waiting for backend |
