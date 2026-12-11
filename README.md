# SkillBridge AI — Academia–Industry Collaboration Portal

SkillBridge connects a student's skill evidence and learning progress with faculty guidance and industry opportunities. This folder contains a local, working prototype based on the supplied project roadmap.

## What the prototype includes

### Student
- Register and log in with a student account.
- Maintain an academic profile, self-reported skills, and a portfolio of projects, certificates, and achievements.
- Take Python, SQL, and JavaScript quizzes. The latest quiz score becomes the verified level for that skill.
- View quiz history and compare skills with Software Developer, Data Analyst, AI Engineer, and Web Developer benchmarks.
- See the matching factors and prioritized skill gaps behind each career indicator, with a practical learning action for each gap.
- Browse opportunities ranked by skill match, apply once, and review application history.
- Approve or decline faculty requests before a faculty member can view learning records.

### Faculty
- Register and log in with a faculty account.
- Request access to a student by their registered email. Student data remains hidden until the student approves.
- Review approved student profiles, skills, assessments, portfolio evidence, and rule-based career indicators.
- View cohort-level skill-gap and performance summaries based only on approved student links.

### Industry / company
- Register and log in as a company.
- Post opportunities with required skills.
- Review applicants to the company's own opportunities and their listed skill evidence.

## Current prototype stack

- Frontend: React 19 and Vite
- Backend: Flask adapted to ASGI with Uvicorn compatibility
- Database: SQLite, created at `backend/sih_portal.db` by default
- Authentication: signed Flask session cookie with password hashing

The PDF's roadmap proposes FastAPI, PostgreSQL, and JWT for a later architecture phase. This copy retains the existing Flask/SQLite stack so it remains straightforward to run locally. The skill-gap and career indicators are deterministic rules, not machine-learning predictions or industry certification.

## Run on Windows

Open two terminals.

### 1. Backend

```bat
cd backend
python -m venv venv
venv\Scripts\activate
python -m pip install -r requirements.txt
set SECRET_KEY=use-a-long-random-secret
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

If Uvicorn is not installed in the virtual environment, run `python -m pip install uvicorn` once. The API listens at `http://127.0.0.1:8000`. Keep the backend terminal open.

### 2. Frontend

```bat
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite. Vite forwards `/api` requests to the backend.

## Data and accounts

The backend creates missing tables at startup and keeps existing SQLite users and records. New profile, portfolio, and faculty-consent tables are added automatically. Set `DB_PATH` to use a different database file. For production, set a strong `SECRET_KEY`, use HTTPS, and set `COOKIE_SECURE=true`.

If `SECRET_KEY` is not set, the backend generates a temporary random key at startup. Local sessions will reset when the server restarts; set a stable secret through the environment for persistent sessions.

Create separate student, faculty, and company accounts on the registration page. To try faculty monitoring, create a student account first, then a faculty account. Faculty requests access using the student's registered email; approve it in the student's Profile section.

Accounts created by the earlier prototype with the `academician` and `industry` role labels are mapped to the faculty and company workspaces when they log in.

## Recommendation behavior

- Quiz scores are the latest verified level for that skill; otherwise, the strongest self-reported level is used.
- Career match scores compare those levels with fixed role benchmarks in `backend/main.py` and explain each skill's current level, target, and gap.
- Opportunity scores are the average of the student's levels for required skills. Missing skills count as zero.
- These scores are guidance for the prototype. They do not prove job readiness or guarantee an interview or offer.

## Known limitations and next production steps

- Assessments are short multiple-choice quizzes; practical coding tasks, adaptive question banks, and anti-cheating controls are not included.
- Faculty access is student-consented per account; institution-managed cohort provisioning and audit logs are not included.
- Industry roles and learning actions are a small, static rule set. They need employer and faculty validation and regular updates.
- There is no external LLM integration, so the product does not claim generated AI advice.
- Production deployment still needs HTTPS, secure secret management, database migrations and backups, monitoring, rate limits, accessibility review, and load testing.
- A future architecture phase can migrate the prototype to FastAPI, PostgreSQL, and JWT after the workflows and data model are validated.

