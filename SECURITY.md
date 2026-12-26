# Security policy

Do not disclose credentials, tokens, personal financial data or exploitable details in public issues. Report suspected vulnerabilities privately to the repository maintainers with reproduction steps and affected commit.

The application uses HTTP-only session cookies, ownership-scoped resources, expiring single-use account tokens, security headers, privacy-safe request logging and explicit feature flags. Deployment still requires TLS, secret management, dependency monitoring, protected backups and an independent security review.

See `docs/SECURITY_AUDIT.md` and `docs/PRIVACY_AND_SECURITY.md` for current controls and limitations.
