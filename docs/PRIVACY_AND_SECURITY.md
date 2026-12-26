# Privacy and security

Anonymous calculations do not require an account. Authenticated workspace resources are scoped to the authenticated user; IDs cannot be used to read another user’s resource. Financial data is not logged in request bodies and is never automatically sent to the AI provider. Conversation persistence requires explicit consent.

Account deletion removes the fallback user, session and associated in-memory resources. MongoDB deployments must enforce the same owner filters and configure backups/retention appropriately. CSRF risk is reduced by HTTP-only `SameSite=Strict` cookies and an allowlisted CORS policy; a production deployment should add an origin/CSRF token middleware if cross-site workflows are introduced.

## Draft privacy notice

Future Cost Planner can be used anonymously. Anonymous calculation inputs are sent only to the configured application services needed to calculate a result and are not intentionally associated with names, email addresses or analytics identifiers. Request logs contain method, route, status, duration and a request ID, not request bodies or financial values.

Account and financial-profile persistence is disabled by default. If enabled later, stored information will be associated with the account, retained under an explicit policy and deletable through account controls. External AI providers must remain disabled or require explicit consent before personal financial inputs are included. This is a technical draft requiring legal review.
