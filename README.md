# SkillBridge Portal

Student skill verification and opportunity platform.

## Current stack

- Backend: Flask, SQLite, Flask sessions
- Frontend: React and Vite
- Roles currently supported by the UI: student and company

## Run locally on Windows

### 1. Start the Flask backend

Open Command Prompt in `backend` and start the backend:

```bat
venv\Scripts\activate
python -m pip install -r requirements.txt
set SECRET_KEY=replace-with-a-random-secret
python main.py
```

Install the requirements once per virtual environment. The Flask backend is adapted for Uvicorn, so either `python -m uvicorn main:app --reload` or `python main.py` starts it on port 8000.

The API listens at `http://127.0.0.1:8000`. Keep this terminal open. The backend uses `backend/sih_portal.db` and creates any missing tables at startup. Set `DB_PATH` if you want to store the database elsewhere.

### 2. Start the React frontend

Open a second Command Prompt in `frontend`:

```bat
npm install
npm run dev
```

Open the local URL printed by Vite. Vite forwards `/api` requests to the Flask server, so the browser uses the Flask session cookie without a bearer token.

## Current connected flows

- Register and log in as a student or company
- Student: view and add skills, take available Python, SQL, or JavaScript quizzes, see opportunities ranked by skill match, and apply
- Company: post opportunities and browse the opportunity list
- Logout clears the Flask session

The match score is the average of the student's levels for an opportunity's required skills. Missing skills count as 0. The latest quiz score takes precedence over a self-reported level.

Application history, company applicant views, profile editing, and institutional analytics still need backend support.

