# DevConnect API

> A production-style backend for a developer Q&A platform — exposing the **same business logic over both REST and GraphQL**, backed by a **SQL database** and a **Redis caching layer**, with JWT auth, rate limiting, and Docker.

Built to demonstrate the core skills of backend/API engineering: clean service architecture, dual API surfaces, caching for performance, and SQL + NoSQL working together.

---

## Highlights

- 🔁 **REST *and* GraphQL** — both APIs delegate to one shared, OOP service layer (no duplicated logic)
- 🗄️ **SQL (relational)** — Prisma ORM over SQLite (dev) / PostgreSQL (prod): users, questions, answers, tags, votes
- ⚡ **Redis caching (NoSQL)** — read-through cache on hot reads, automatic invalidation on writes, view counters
- 🚦 **Rate limiting** — fixed-window limiter backed by Redis (per-IP)
- 🔐 **JWT authentication** — register / login, protected mutations
- 🧱 **OOP service layer** — `UserService`, `QuestionService`, `AnswerService` encapsulate business logic
- 🧪 **Tests** — Jest unit tests for cache + auth (run with zero external services)
- 🐳 **Docker** — `docker-compose` spins up API + Postgres + Redis
- 🛟 **Runs anywhere** — if Redis isn't available, it transparently falls back to an in-memory cache

> **Maps directly to real backend JDs:** "design and maintain REST APIs", "GraphQL", "build API caching layers to reduce latency", "SQL / No-SQL", "OOP fundamentals", "Node.js".

---

## Architecture

```
                    ┌──────────────┐        ┌──────────────┐
   HTTP  ──────────▶│  REST  /api  │        │ GraphQL /graphql│
                    └──────┬───────┘        └───────┬──────┘
                           │  (shared auth context) │
                           ▼                        ▼
                    ┌─────────────────────────────────────┐
                    │     Service layer (OOP business logic) │
                    │  UserService · QuestionService · ...   │
                    └───────┬───────────────────────┬───────┘
                            │ read-through cache     │ ORM
                            ▼                        ▼
                    ┌──────────────┐         ┌──────────────┐
                    │  Redis (NoSQL)│         │ SQL (Prisma)  │
                    │ cache · limits│         │ Postgres/SQLite│
                    └──────────────┘         └──────────────┘
```

**Caching strategy:** list/detail reads check Redis first; on a miss they hit SQL and populate the cache with a TTL. Any write (`createQuestion`, `addAnswer`, `voteAnswer`) invalidates the affected keys (`questions:list:*`, `questions:detail:<id>`), so reads stay fast without serving stale data.

---

## Tech Stack

| Layer | Tech |
|-------|------|
| Runtime | Node.js (ESM) |
| REST | Express |
| GraphQL | Apollo Server v4 |
| ORM / SQL | Prisma + SQLite (dev) / PostgreSQL (prod) |
| Cache / NoSQL | Redis (ioredis) with in-memory fallback |
| Auth | JWT + bcrypt |
| Tests | Jest |
| Deploy | Docker + docker-compose |

---

## Quick Start (local, zero infra)

```bash
npm install
cp .env.example .env            # defaults use SQLite + in-memory cache
npx prisma migrate dev --name init
npm run db:seed                 # optional sample data (alice/bob, password123)
npm run dev
```

- REST → `http://localhost:4000/api`
- GraphQL playground → `http://localhost:4000/graphql`
- Health → `http://localhost:4000/health`

### With Docker (Postgres + Redis)

1. In `prisma/schema.prisma`, set `provider = "postgresql"`.
2. Run:
```bash
docker compose up --build
```

---

## REST API

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/auth/register` | — | Create account → `{ token, user }` |
| `POST` | `/api/auth/login` | — | Log in → `{ token, user }` |
| `GET`  | `/api/questions?page=1&limit=10&tag=redis` | — | Paginated list (cached) |
| `GET`  | `/api/questions/:id` | — | Question + answers (cached, counts a view) |
| `POST` | `/api/questions` | ✅ | Create a question |
| `POST` | `/api/questions/:id/answers` | ✅ | Answer a question |
| `POST` | `/api/answers/:id/vote` | ✅ | Vote (`{ "value": 1 }`) |

Send auth as `Authorization: Bearer <token>`.

### Example
```bash
# register
curl -X POST localhost:4000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"username":"sam","email":"sam@dev.com","password":"secret123"}'

# create a question (use the token from above)
curl -X POST localhost:4000/api/questions \
  -H 'Content-Type: application/json' -H "Authorization: Bearer <TOKEN>" \
  -d '{"title":"How to index Postgres?","body":"...","tags":["postgres","sql"]}'
```

---

## GraphQL API

```graphql
query {
  questions(page: 1, limit: 5, tag: "redis") {
    total
    cached
    items { id title author { username } answerCount tags }
  }
}

mutation {
  login(email: "alice@dev.com", password: "password123") { token }
}
```
Authenticated mutations need the `Authorization: Bearer <token>` header.

---

## Tests

```bash
npm test
```
Covers the cache layer (set/get, TTL expiry, wildcard invalidation, counters) and auth utilities (JWT round-trip, password hashing) — no DB or Redis required.

---

## Author

**Updesh Bajaj** — [Portfolio](https://updesh-4.github.io/Portfolio/) · [GitHub](https://github.com/updesh-4) · [LinkedIn](https://linkedin.com/in/updesh-bajaj)
