from flask import Flask, request, jsonify, session
from werkzeug.security import generate_password_hash, check_password_hash
from asgiref.wsgi import WsgiToAsgi
import sqlite3
import os
import secrets
from datetime import datetime
import json
import re

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY") or secrets.token_urlsafe(32)
DB_PATH = os.environ.get("DB_PATH", os.path.join(os.path.dirname(__file__), "sih_portal.db"))

# ---------------- DB CONNECTION ----------------
def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn

# ---------------- INIT DB ----------------
def init_db():
    conn = get_conn()
    c = conn.cursor()
    c.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE NOT NULL,
            hashed_password TEXT NOT NULL,
            role TEXT NOT NULL,
            name TEXT NOT NULL,
            created_at TEXT
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS student_skills (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id),
            skill_name TEXT NOT NULL,
            level REAL DEFAULT 50
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS quiz_results (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id),
            skill_name TEXT NOT NULL,
            score REAL NOT NULL,
            total INTEGER NOT NULL,
            taken_at TEXT
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS opportunities (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            company_id INTEGER NOT NULL REFERENCES users(id),
            title TEXT NOT NULL,
            description TEXT,
            required_skills TEXT NOT NULL,
            created_at TEXT
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS applications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id),
            opportunity_id INTEGER NOT NULL REFERENCES opportunities(id),
            applied_at TEXT
        )
    """)
    conn.commit()
    conn.close()

# ---------------- QUIZ QUESTION BANK ----------------
QUIZ_QUESTIONS = {
    "python": [
        {
            "question": "Which keyword is used to define a function in Python?",
            "options": ["func", "def", "function", "define"],
            "answer": 1
        },
        {
            "question": "What is the output of: print(type([])) ?",
            "options": ["<class 'tuple'>", "<class 'dict'>", "<class 'list'>", "<class 'set'>"],
            "answer": 2
        },
        {
            "question": "Which of these is immutable?",
            "options": ["list", "dictionary", "set", "tuple"],
            "answer": 3
        },
        {
            "question": "How do you start a comment in Python?",
            "options": ["//", "<!--", "#", "/*"],
            "answer": 2
        },
        {
            "question": "What does len('hello') return?",
            "options": ["4", "5", "6", "Error"],
            "answer": 1
        }
    ],
    "sql": [
        {
            "question": "Which SQL statement retrieves data from a table?",
            "options": ["GET", "SELECT", "FETCH", "PULL"],
            "answer": 1
        },
        {
            "question": "Which clause filters rows in SQL?",
            "options": ["GROUP BY", "ORDER BY", "WHERE", "HAVING"],
            "answer": 2
        },
        {
            "question": "Which SQL function counts rows?",
            "options": ["SUM()", "TOTAL()", "COUNT()", "NUMBER()"],
            "answer": 2
        },
        {
            "question": "PRIMARY KEY in a table must be...",
            "options": ["Unique and not null", "Null allowed", "Duplicate allowed", "Text only"],
            "answer": 0
        },
        {
            "question": "Which statement removes all rows but keeps the table?",
            "options": ["DROP TABLE", "DELETE", "TRUNCATE", "REMOVE"],
            "answer": 2
        }
    ],
    "javascript": [
        {
            "question": "Which keyword declares a block-scoped variable?",
            "options": ["var", "let", "function", "define"],
            "answer": 1
        },
        {
            "question": "What does '===' check?",
            "options": ["Value only", "Type only", "Value and type", "Reference only"],
            "answer": 2
        },
        {
            "question": "Which method converts JSON string to object?",
            "options": ["JSON.parse()", "JSON.stringify()", "JSON.toObject()", "JSON.convert()"],
            "answer": 0
        },
        {
            "question": "Array indices in JavaScript start at...",
            "options": ["1", "0", "-1", "Depends"],
            "answer": 1
        },
        {
            "question": "Which is NOT a JavaScript data type?",
            "options": ["string", "boolean", "float", "undefined"],
            "answer": 2
        }
    ]
}


def normalize_skill_name(skill_name):
    """Normalize spacing and case so skill matching is case-insensitive."""
    return " ".join(str(skill_name or "").casefold().split())


def parse_required_skills(value):
    """Read the comma-separated format used by the opportunity form."""
    if isinstance(value, list):
        candidates = value
    else:
        raw = str(value or "").strip()
        try:
            parsed = json.loads(raw)
            candidates = parsed if isinstance(parsed, list) else re.split(r"[,;\n]", raw)
        except (json.JSONDecodeError, TypeError):
            candidates = re.split(r"[,;\n]", raw)

    skills = []
    seen = set()
    for candidate in candidates:
        label = str(candidate).strip().strip("[]").strip().strip("\"'").strip()
        key = normalize_skill_name(label)
        if label and key and key not in seen:
            skills.append(label)
            seen.add(key)
    return skills

# ---------------- AUTH ROUTES ----------------
@app.route("/api/register", methods=["POST"])
def register():
    data = request.get_json()
    email = data.get("email", "").lower().strip()
    password = data.get("password", "")
    role = data.get("role", "student")
    name = data.get("name", "")

    if not email or not password or not name:
        return jsonify({"error": "Missing required fields"}), 400

    conn = get_conn()
    c = conn.cursor()
    try:
        c.execute(
            "INSERT INTO users (email, hashed_password, role, name, created_at) VALUES (?, ?, ?, ?, ?)",
            (email, generate_password_hash(password), role, name, datetime.utcnow().isoformat())
        )
        conn.commit()
        return jsonify({"message": "Registered successfully"}), 201
    except sqlite3.IntegrityError:
        conn.rollback()
        return jsonify({"error": "Email already exists"}), 409
    finally:
        conn.close()

@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json()
    email = data.get("email", "").lower().strip()
    password = data.get("password", "")

    conn = get_conn()
    c = conn.cursor()
    c.execute("SELECT id, hashed_password, role, name FROM users WHERE email = ?", (email,))
    user = c.fetchone()
    conn.close()

    if user and check_password_hash(user[1], password):
        session["user_id"] = user[0]
        session["role"] = user[2]
        session["name"] = user[3]
        return jsonify({"message": "Login successful", "role": user[2], "name": user[3]})
    return jsonify({"error": "Invalid credentials"}), 401

@app.route("/api/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"message": "Logged out"})

# ---------------- QUIZ ROUTES ----------------
@app.route("/api/quiz/<skill>", methods=["GET"])
def get_quiz(skill):
    if "user_id" not in session:
        return jsonify({"error": "Not logged in"}), 401
    skill = skill.lower()
    if skill not in QUIZ_QUESTIONS:
        return jsonify({"error": "Quiz not found"}), 404
    # Send questions WITHOUT answers
    questions = [
        {"id": i, "question": q["question"], "options": q["options"]}
        for i, q in enumerate(QUIZ_QUESTIONS[skill])
    ]
    return jsonify({"skill": skill, "questions": questions})

@app.route("/api/quiz/<skill>/submit", methods=["POST"])
def submit_quiz(skill):
    if "user_id" not in session:
        return jsonify({"error": "Not logged in"}), 401
    skill = skill.lower()
    if skill not in QUIZ_QUESTIONS:
        return jsonify({"error": "Quiz not found"}), 404

    data = request.get_json()
    answers = data.get("answers", {})  # {"0": 2, "1": 1, ...}

    questions = QUIZ_QUESTIONS[skill]
    score = 0
    for i, q in enumerate(questions):
        if answers.get(str(i)) == q["answer"]:
            score += 1

    total = len(questions)
    percentage = (score / total) * 100

    conn = get_conn()
    c = conn.cursor()
    c.execute(
        "INSERT INTO quiz_results (user_id, skill_name, score, total, taken_at) VALUES (?, ?, ?, ?, ?)",
        (session["user_id"], skill, percentage, total, datetime.utcnow().isoformat())
    )
    # Also update student skill level
    c.execute(
        "INSERT INTO student_skills (user_id, skill_name, level) VALUES (?, ?, ?)",
        (session["user_id"], skill, percentage)
    )
    conn.commit()
    conn.close()

    return jsonify({"score": score, "total": total, "percentage": percentage})

# ---------------- SKILLS ROUTES ----------------
@app.route("/api/skills", methods=["GET"])
def get_skills():
    if "user_id" not in session:
        return jsonify({"error": "Not logged in"}), 401
    conn = get_conn()
    c = conn.cursor()
    c.execute("SELECT id, skill_name, level FROM student_skills WHERE user_id = ?", (session["user_id"],))
    skills = [{"id": r[0], "skill_name": r[1], "level": r[2]} for r in c.fetchall()]
    conn.close()
    return jsonify(skills)

@app.route("/api/skills", methods=["POST"])
def add_skill():
    if "user_id" not in session:
        return jsonify({"error": "Not logged in"}), 401
    data = request.get_json()
    conn = get_conn()
    c = conn.cursor()
    c.execute(
        "INSERT INTO student_skills (user_id, skill_name, level) VALUES (?, ?, ?)",
        (session["user_id"], data["skill_name"], data.get("level", 50))
    )
    conn.commit()
    conn.close()
    return jsonify({"message": "Skill added"}), 201

# ---------------- OPPORTUNITIES ----------------
@app.route("/api/opportunities", methods=["GET"])
def get_opportunities():
    conn = get_conn()
    c = conn.cursor()
    c.execute("""
        SELECT o.id, o.title, o.description, o.required_skills, u.name
        FROM opportunities o JOIN users u ON o.company_id = u.id
        ORDER BY o.id DESC
    """)
    jobs = [
        {"id": r[0], "title": r[1], "description": r[2], "required_skills": r[3], "company": r[4]}
        for r in c.fetchall()
    ]
    conn.close()
    return jsonify(jobs)


@app.route("/api/matches", methods=["GET"])
def get_matches():
    if "user_id" not in session:
        return jsonify({"error": "Not logged in"}), 401
    if session.get("role") != "student":
        return jsonify({"error": "Student access only"}), 403

    conn = get_conn()
    c = conn.cursor()

    # Start with self-reported levels. If duplicate rows exist, retain the
    # strongest entered level until a verified quiz score is available.
    c.execute(
        "SELECT skill_name, level FROM student_skills WHERE user_id = ? ORDER BY id",
        (session["user_id"],)
    )
    student_skills = {}
    for skill_name, level in c.fetchall():
        key = normalize_skill_name(skill_name)
        if key:
            existing = student_skills.get(key)
            level = max(0.0, min(100.0, float(level or 0)))
            if existing is None or level > existing["level"]:
                student_skills[key] = {"level": level, "verified": False}

    # A quiz score is the latest verified level for that skill and takes
    # precedence over any self-reported value.
    c.execute(
        """
        SELECT skill_name, score
        FROM quiz_results
        WHERE user_id = ?
        ORDER BY id DESC
        """,
        (session["user_id"],)
    )
    verified_skills = set()
    for skill_name, score in c.fetchall():
        key = normalize_skill_name(skill_name)
        if key and key not in verified_skills:
            score = max(0.0, min(100.0, float(score or 0)))
            student_skills[key] = {"level": score, "verified": True}
            verified_skills.add(key)

    c.execute(
        """
        SELECT o.id, o.title, o.description, o.required_skills, u.name
        FROM opportunities o
        JOIN users u ON o.company_id = u.id
        ORDER BY o.id DESC
        """
    )

    matches = []
    for opportunity_id, title, description, raw_required_skills, company in c.fetchall():
        required_skills = parse_required_skills(raw_required_skills)
        breakdown = []
        total_level = 0.0

        for skill_name in required_skills:
            skill = student_skills.get(normalize_skill_name(skill_name))
            level = skill["level"] if skill else 0.0
            total_level += level
            breakdown.append({
                "skill": skill_name,
                "your_level": round(level, 1),
                "matched": skill is not None,
                "verified": bool(skill and skill["verified"]),
            })

        match_score = round(total_level / len(required_skills), 1) if required_skills else 0.0
        matches.append({
            "id": opportunity_id,
            "title": title,
            "description": description,
            "required_skills": required_skills,
            "company": company,
            "match_score": match_score,
            "breakdown": breakdown,
            "missing_skills": [item["skill"] for item in breakdown if not item["matched"]],
        })

    conn.close()
    matches.sort(key=lambda item: (item["match_score"], item["id"]), reverse=True)
    return jsonify(matches)

@app.route("/api/opportunities", methods=["POST"])
def create_opportunity():
    if "user_id" not in session or session.get("role") != "company":
        return jsonify({"error": "Company access only"}), 403
    data = request.get_json()
    conn = get_conn()
    c = conn.cursor()
    c.execute(
        "INSERT INTO opportunities (company_id, title, description, required_skills, created_at) VALUES (?, ?, ?, ?, ?)",
        (session["user_id"], data["title"], data.get("description", ""), data["required_skills"], datetime.utcnow().isoformat())
    )
    conn.commit()
    conn.close()
    return jsonify({"message": "Opportunity created"}), 201

# ---------------- APPLICATIONS ----------------
@app.route("/api/apply/<int:opp_id>", methods=["POST"])
def apply(opp_id):
    if "user_id" not in session or session.get("role") != "student":
        return jsonify({"error": "Student access only"}), 403
    conn = get_conn()
    c = conn.cursor()
    c.execute(
        "INSERT INTO applications (user_id, opportunity_id, applied_at) VALUES (?, ?, ?)",
        (session["user_id"], opp_id, datetime.utcnow().isoformat())
    )
    conn.commit()
    conn.close()
    return jsonify({"message": "Applied successfully"}), 201

# Uvicorn expects ASGI, while Flask exposes WSGI. Keep the Flask object for
# its built-in server and adapt it for Uvicorn.
flask_app = app
init_db()
app = WsgiToAsgi(flask_app)

# ---------------- RUN ----------------
if __name__ == "__main__":
    flask_app.run(host="127.0.0.1", port=8000, debug=True)
