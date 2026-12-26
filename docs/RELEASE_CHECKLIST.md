# Release checklist — published RC4 and subsequent quality candidate

- [x] Shared engine regression and 1,000 seeded scenarios.
- [x] Real Mongo integration, ownership isolation, expiry and token journeys.
- [x] Semantic retrieval index, 50-query metrics, citation checks and abstention.
- [x] PDF/CSV validity tests and saved-analysis ownership test.
- [x] Local MLflow registry, champion/challenger and serving smoke test.
- [x] DVC pipeline metadata and reproducible evaluation commands.
- [x] Desktop/mobile visual tests and connected browser journeys.
- [x] npm and Python dependency audits.
- [x] Docker Compose execution on a Docker-capable CI runner (PR #2 and combined PR verification).
- [x] Real Redis distributed-rate-limit verification (PR #2 and combined PR verification).
- [ ] Hosted MLflow/DVC/observability deployment.
- [x] RBI/OEA source-workbook reconciliation and model activation on main; independent publisher-side checksums unavailable.
- [ ] Independent security/accessibility review.

RC3 final main CI: 7/7 passed (run 51964833130). RC4 is published; final main CI 7/7 (run 51967596411). Subsequent quality changes require new CI; see QUALITY_EVIDENCE.md. Unchecked items remain blockers for stable public production. This checklist supports an RC designation only for local/CI verification.
