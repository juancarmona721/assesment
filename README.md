# Workspace App (Riwi Co. S.A.S.)

A modern and secure internal messaging system equipped with an AI Copilot (RAG approach) that strictly respects each employee's permissions and context.

## Prerequisites
- Docker and Docker Compose installed.
- Node.js (v18+) if you wish to run development scripts locally.
- A Supabase account (or local PostgreSQL 15+ with the pgvector extension).

## Setup Instructions

1. **Clone the repository and configure variables:**
   ```bash
   cp env.example .env
   ```
   Fill `.env` with your Supabase credentials (or pgvector-compatible Postgres database) and your OpenAI API Key.

2. **Start the services:**
   The entire infrastructure (Node Backend, Python Backend, and static Frontend) can be started with a single command:
   ```bash
   docker-compose up --build -d
   ```
   *The frontend will be available at `http://localhost:3000`*.

3. **Run migrations and load the Seed data:**
   If the database is empty, you must first run the DDL (located at `src/infrastructure/database/migrations/001_initial_schema.sql`).
   Then, run the initial data population script:
   ```bash
   npm install pg dotenv
   node db_seed.js
   ```

## QA Testing
The project includes a suite of security tests to validate Row Level Security (RLS) directly against PostgreSQL.
```bash
npm test
```
This will verify that unauthorized users cannot read private channels.

## Documentation & Deliverables
Check the files in the root directory for the evidence required by the rubric:
- `seed.json`: Entity analysis, relationships, and normalization process up to 3NF.
- `ARCHITECTURE.md`: Explanation of the Clean Architecture layers model.
- `DECISIONS.md`: Technical trade-offs and MVP cut justifications.
