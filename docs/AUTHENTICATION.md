# Authentication

Registration and login use Node `scrypt` password hashing and opaque random server-side session tokens in HTTP-only, `SameSite=Strict` cookies. Tokens are never placed in localStorage. Authentication errors are generic and login attempts are rate-limited in the fallback store.

Install backend dependencies with `cd backend && npm install`, set `MONGODB_URI`, and run the service. Production deployment must use HTTPS so the secure cookie flag is enabled. Password reset and email verification are intentionally pending because no delivery provider is configured.
