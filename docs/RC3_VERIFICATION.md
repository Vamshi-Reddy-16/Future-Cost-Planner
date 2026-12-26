# RC.3 verification work (non-deployment)

This branch targets runtime verification, not a stable release. The existing RC.2 tag stays unchanged.

- Redis fixed-window increment and expiry are atomic; reset and retry headers reflect the active window. Integration checks require a real Redis service in CI, exercise two independent clients, concurrency, expiry and client isolation.
- Compose uses a private Redis service and a backend image build context containing the shared financial engine. CI now starts the stack and checks the Nginx API proxy, ML connectivity and Redis PING, rather than claiming runtime success from image construction alone.
- The CI browser command runs the connected journeys and keyboard/label smoke checks in addition to visual checks. This is automated accessibility coverage, **not** an independent accessibility or security review.
- No hosted infrastructure has been provisioned.
- Official data reconciliation is still pending original, attributable RBI DBIE HPI and DPIIT/OEA WPI extracts. The government OGD WPI catalog is an additional legitimate source: https://data.gov.in/resource/wholesale-price-index-base-year-2011-12-till-last-month. Do not claim source authentication until original values, identifiers, period mapping, hashes and maintainer approval are available.
- Outcomes are pending the branch CI run. Do not mark the release checklist complete merely because a test was added.
