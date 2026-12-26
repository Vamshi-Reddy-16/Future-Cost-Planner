# Database architecture

Phase 7 defines Mongoose schema models for users, financial profiles, goals, saved analyses, contributions and optional conversations. `MONGODB_URI` supports local MongoDB or Atlas; connection attempts use a short server-selection timeout and the app remains usable anonymously if MongoDB is absent.

The current restricted environment does not have MongoDB or the Mongoose package installed, so database-backed persistence is not claimed as verified. The runtime adapter is optional and the isolated ownership tests use an in-memory test store. Before enabling persistence, install and lock the adapter with `cd backend && npm install mongoose --save`, then run a real isolated MongoDB integration test.
