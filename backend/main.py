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
app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=os.environ.get("COOKIE_SECURE", "false").lower() == "true",
)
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
    c.execute("""
        CREATE TABLE IF NOT EXISTS student_profiles (
            user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            department TEXT DEFAULT '',
            academic_year TEXT DEFAULT '',
            career_goal TEXT DEFAULT '',
            bio TEXT DEFAULT '',
            updated_at TEXT
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS portfolio_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            item_type TEXT NOT NULL CHECK(item_type IN ('project', 'certificate', 'achievement')),
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            url TEXT DEFAULT '',
            issuer TEXT DEFAULT '',
            created_at TEXT
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS faculty_student_links (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            faculty_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'accepted', 'declined')),
            created_at TEXT,
            UNIQUE(faculty_id, student_id)
        )
    """)
    c.execute("CREATE INDEX IF NOT EXISTS idx_skills_user ON student_skills(user_id)")
    c.execute("CREATE INDEX IF NOT EXISTS idx_quiz_user ON quiz_results(user_id, id)")
    c.execute("CREATE INDEX IF NOT EXISTS idx_applications_user ON applications(user_id, opportunity_id)")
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
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).lower().strip()
    password = str(data.get("password", ""))
    role = str(data.get("role", "student"))
    name = str(data.get("name", "")).strip()

    if not email or not password or not name:
        return jsonify({"error": "Missing required fields"}), 400
    if role not in {"student", "faculty", "company"}:
        return jsonify({"error": "Choose student, faculty, or company account"}), 400
    if len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters"}), 400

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
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).lower().strip()
    password = str(data.get("password", ""))

    conn = get_conn()
    c = conn.cursor()
    c.execute("SELECT id, hashed_password, role, name FROM users WHERE email = ?", (email,))
    user = c.fetchone()
    conn.close()

    if user and check_password_hash(user[1], password):
        session["user_id"] = user[0]
        session["role"] = normalize_role(user[2])
        session["name"] = user[3]
        return jsonify({"message": "Login successful", "role": normalize_role(user[2]), "name": user[3]})
    return jsonify({"error": "Invalid credentials"}), 401

@app.route("/api/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"message": "Logged out"})

# ---------------- QUIZ ROUTES ----------------
@app.route("/api/quiz/<skill>", methods=["GET"])
def get_quiz(skill):
    if not require_role("student"):
        return jsonify({"error": "Student access only"}), 403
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
    if not require_role("student"):
        return jsonify({"error": "Student access only"}), 403
    skill = skill.lower()
    if skill not in QUIZ_QUESTIONS:
        return jsonify({"error": "Quiz not found"}), 404

    data = request.get_json(silent=True) or {}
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
    if not require_role("student"):
        return jsonify({"error": "Student access only"}), 403
    skills = student_skill_map(session["user_id"])
    return jsonify([{"id": row["id"], "skill_name": row["name"], "level": row["level"], "verified": row["verified"]} for row in skills.values()])

@app.route("/api/skills", methods=["POST"])
def add_skill():
    if not require_role("student"):
        return jsonify({"error": "Student access only"}), 403
    conn = get_conn()
    c = conn.cursor()
    data = request.get_json(silent=True) or {}
    skill_name = str(data.get("skill_name", "")).strip()
    try:
        level = max(0, min(100, float(data.get("level", 50))))
    except (TypeError, ValueError):
        conn.close()
        return jsonify({"error": "Skill level must be a number from 0 to 100"}), 400
    if not skill_name:
        conn.close()
        return jsonify({"error": "Skill name is required"}), 400
    c.execute(
        "INSERT INTO student_skills (user_id, skill_name, level) VALUES (?, ?, ?)",
        (session["user_id"], skill_name, level)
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
    if not require_role("company"):
        return jsonify({"error": "Company access only"}), 403
    data = request.get_json(silent=True) or {}
    title = str(data.get("title", "")).strip()
    required_skills = parse_required_skills(data.get("required_skills", ""))
    if not title or not required_skills:
        return jsonify({"error": "A title and at least one required skill are needed"}), 400
    conn = get_conn()
    c = conn.cursor()
    c.execute(
        "INSERT INTO opportunities (company_id, title, description, required_skills, created_at) VALUES (?, ?, ?, ?, ?)",
        (session["user_id"], title, str(data.get("description", "")).strip()[:2000], ", ".join(required_skills), datetime.utcnow().isoformat())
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
    c.execute("SELECT id FROM opportunities WHERE id = ?", (opp_id,))
    if not c.fetchone():
        conn.close()
        return jsonify({"error": "Opportunity not found"}), 404
    c.execute("SELECT id FROM applications WHERE user_id = ? AND opportunity_id = ?", (session["user_id"], opp_id))
    if c.fetchone():
        conn.close()
        return jsonify({"error": "You have already applied to this opportunity"}), 409
    c.execute(
        "INSERT INTO applications (user_id, opportunity_id, applied_at) VALUES (?, ?, ?)",
        (session["user_id"], opp_id, datetime.utcnow().isoformat())
    )
    conn.commit()
    conn.close()
    return jsonify({"message": "Applied successfully"}), 201


# ---------------- STUDENT PROFILE, PORTFOLIO, AND CAREER GUIDANCE ----------------
CAREER_ROLES = {
    "Software Developer": {"Python": 65, "Data Structures": 65, "SQL": 45, "Git": 40, "Java": 45},
    "Data Analyst": {"SQL": 70, "Python": 55, "Statistics": 65, "Excel": 60, "Power BI": 55},
    "AI Engineer": {"Python": 75, "Machine Learning": 70, "Statistics": 60, "SQL": 40, "Data Structures": 50},
    "Web Developer": {"JavaScript": 70, "React": 65, "HTML": 55, "CSS": 55, "Git": 40},
}

LEARNING_STEPS = {
    "Python": "Practice functions, collections, debugging, and a small data or automation project.",
    "Data Structures": "Study arrays, linked lists, stacks, queues, trees, and timed problem solving.",
    "SQL": "Practice filtering, joins, aggregation, subqueries, and data modeling.",
    "Git": "Use branches, commits, pull requests, and a clean project history.",
    "Java": "Review object-oriented programming, collections, exceptions, and build a small application.",
    "Statistics": "Practice descriptive statistics, probability, sampling, and interpreting results.",
    "Excel": "Work with formulas, lookups, pivot tables, and clear data summaries.",
    "Power BI": "Model a dataset and build a dashboard with useful filters and measures.",
    "Machine Learning": "Learn model evaluation, feature preparation, and a small end-to-end prediction project.",
    "JavaScript": "Practice browser fundamentals, asynchronous code, and accessible interactive interfaces.",
    "React": "Build reusable components, forms, stateful flows, and data-driven pages.",
    "HTML": "Create semantic, accessible page structures and forms.",
    "CSS": "Practice responsive layouts, reusable styles, and keyboard-visible focus states.",
}


def normalize_role(role):
    return {"academician": "faculty", "industry": "company"}.get(role, role)


def current_session_role():
    return normalize_role(session.get("role"))


def require_role(role):
    return "user_id" in session and current_session_role() == role


def student_skill_map(user_id):
    conn = get_conn()
    c = conn.cursor()
    c.execute("SELECT id, skill_name, level FROM student_skills WHERE user_id = ? ORDER BY id", (user_id,))
    result = {}
    for row_id, name, level in c.fetchall():
        key = normalize_skill_name(name)
        if key:
            clean_level = max(0.0, min(100.0, float(level or 0)))
            if key not in result or clean_level > result[key]["level"]:
                result[key] = {"id": row_id, "name": name, "level": clean_level, "verified": False}
    c.execute("SELECT id, skill_name, score FROM quiz_results WHERE user_id = ? ORDER BY id DESC", (user_id,))
    seen = set()
    for result_id, name, score in c.fetchall():
        key = normalize_skill_name(name)
        if key and key not in seen:
            result[key] = {"id": f"quiz-{result_id}", "name": name, "level": max(0.0, min(100.0, float(score or 0))), "verified": True}
            seen.add(key)
    conn.close()
    return result


@app.route("/api/profile", methods=["GET", "PUT"])
def student_profile():
    if not require_role("student"):
        return jsonify({"error": "Student access only"}), 403
    conn = get_conn()
    c = conn.cursor()
    if request.method == "PUT":
        data = request.get_json(silent=True) or {}
        allowed = {key: str(data.get(key, "")).strip()[:500] for key in ("department", "academic_year", "career_goal", "bio")}
        c.execute("""
            INSERT INTO student_profiles (user_id, department, academic_year, career_goal, bio, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET department=excluded.department,
              academic_year=excluded.academic_year, career_goal=excluded.career_goal,
              bio=excluded.bio, updated_at=excluded.updated_at
        """, (session["user_id"], allowed["department"], allowed["academic_year"], allowed["career_goal"], allowed["bio"], datetime.utcnow().isoformat()))
        conn.commit()
    c.execute("SELECT email, name, role FROM users WHERE id = ?", (session["user_id"],))
    user = c.fetchone()
    c.execute("SELECT department, academic_year, career_goal, bio FROM student_profiles WHERE user_id = ?", (session["user_id"],))
    profile = c.fetchone()
    conn.close()
    extra = dict(profile) if profile else {"department": "", "academic_year": "", "career_goal": "", "bio": ""}
    return jsonify({"id": session["user_id"], "email": user[0], "name": user[1], **extra})


@app.route("/api/portfolio", methods=["GET", "POST"])
def portfolio():
    if not require_role("student"):
        return jsonify({"error": "Student access only"}), 403
    conn = get_conn()
    c = conn.cursor()
    if request.method == "POST":
        data = request.get_json(silent=True) or {}
        item_type = data.get("item_type", "")
        title = str(data.get("title", "")).strip()[:160]
        if item_type not in {"project", "certificate", "achievement"} or not title:
            conn.close()
            return jsonify({"error": "Choose a valid portfolio type and provide a title"}), 400
        c.execute("INSERT INTO portfolio_items (user_id, item_type, title, description, url, issuer, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                  (session["user_id"], item_type, title, str(data.get("description", "")).strip()[:1200], str(data.get("url", "")).strip()[:500], str(data.get("issuer", "")).strip()[:160], datetime.utcnow().isoformat()))
        conn.commit()
        item_id = c.lastrowid
        conn.close()
        return jsonify({"id": item_id, "message": "Portfolio item added"}), 201
    c.execute("SELECT id, item_type, title, description, url, issuer, created_at FROM portfolio_items WHERE user_id = ? ORDER BY id DESC", (session["user_id"],))
    items = [dict(row) for row in c.fetchall()]
    conn.close()
    return jsonify(items)


@app.route("/api/portfolio/<int:item_id>", methods=["DELETE"])
def delete_portfolio_item(item_id):
    if not require_role("student"):
        return jsonify({"error": "Student access only"}), 403
    conn = get_conn()
    c = conn.cursor()
    c.execute("DELETE FROM portfolio_items WHERE id = ? AND user_id = ?", (item_id, session["user_id"]))
    deleted = c.rowcount
    conn.commit()
    conn.close()
    return (jsonify({"message": "Portfolio item removed"}), 200) if deleted else (jsonify({"error": "Portfolio item not found"}), 404)


@app.route("/api/assessments", methods=["GET"])
def assessment_history():
    if not require_role("student"):
        return jsonify({"error": "Student access only"}), 403
    conn = get_conn()
    c = conn.cursor()
    c.execute("SELECT skill_name, score, total, taken_at FROM quiz_results WHERE user_id = ? ORDER BY id DESC", (session["user_id"],))
    rows = [dict(row) for row in c.fetchall()]
    conn.close()
    return jsonify(rows)


@app.route("/api/career/insights", methods=["GET"])
def career_insights():
    if not require_role("student"):
        return jsonify({"error": "Student access only"}), 403
    skills = student_skill_map(session["user_id"])
    results = []
    for role, requirements in CAREER_ROLES.items():
        breakdown = []
        gap_total = 0.0
        fit_total = 0.0
        for skill_name, target in requirements.items():
            current = skills.get(normalize_skill_name(skill_name))
            level = current["level"] if current else 0.0
            gap = max(0.0, target - level)
            gap_total += gap
            fit_total += min(100.0, level / target * 100) if target else 100.0
            breakdown.append({"skill": skill_name, "current": round(level, 1), "target": target,
                              "gap": round(gap, 1), "verified": bool(current and current["verified"])})
        score = round(fit_total / len(requirements), 1)
        results.append({"role": role, "match_score": score, "breakdown": breakdown,
                        "gaps": [item for item in breakdown if item["gap"] > 0]})
    results.sort(key=lambda row: row["match_score"], reverse=True)
    requested = request.args.get("role")
    if not requested:
        conn = get_conn()
        c = conn.cursor()
        c.execute("SELECT career_goal FROM student_profiles WHERE user_id=?", (session["user_id"],))
        saved_goal = c.fetchone()
        conn.close()
        requested = saved_goal[0] if saved_goal and saved_goal[0] else None
    selected = next((row for row in results if row["role"] == requested), results[0] if results else None)
    roadmap = []
    if selected:
        for item in sorted(selected["gaps"], key=lambda row: row["gap"], reverse=True):
            roadmap.append({"skill": item["skill"], "current": item["current"], "target": item["target"],
                            "gap": item["gap"], "action": LEARNING_STEPS.get(item["skill"], "Practice this skill with a small project and reassess your progress.")})
    return jsonify({"roles": results, "selected_role": selected["role"] if selected else None,
                    "roadmap": roadmap, "method": "Rule-based indicator from your latest quiz scores and self-reported skills. It is guidance, not a hiring guarantee."})


# ---------------- FACULTY MONITORING WITH STUDENT-CONSENTED ACCESS ----------------
@app.route("/api/faculty/link-requests", methods=["GET", "POST"])
def faculty_link_requests():
    if request.method == "POST":
        if not require_role("faculty"):
            return jsonify({"error": "Faculty access only"}), 403
        data = request.get_json(silent=True) or {}
        email = str(data.get("email", "")).lower().strip()
        conn = get_conn()
        c = conn.cursor()
        c.execute("SELECT id FROM users WHERE email = ? AND role = 'student'", (email,))
        student = c.fetchone()
        if not student:
            conn.close()
            return jsonify({"error": "No student account found for that email"}), 404
        if student[0] == session["user_id"]:
            conn.close()
            return jsonify({"error": "You cannot link your own account"}), 400
        c.execute("""INSERT INTO faculty_student_links (faculty_id, student_id, status, created_at)
                    VALUES (?, ?, 'pending', ?)
                    ON CONFLICT(faculty_id, student_id) DO UPDATE SET status='pending', created_at=excluded.created_at
                    WHERE faculty_student_links.status='declined'""",
                  (session["user_id"], student[0], datetime.utcnow().isoformat()))
        conn.commit()
        conn.close()
        return jsonify({"message": "Access request sent. The student must approve it."}), 201
    if "user_id" not in session:
        return jsonify({"error": "Not logged in"}), 401
    conn = get_conn()
    c = conn.cursor()
    if current_session_role() == "student":
        c.execute("SELECT l.id, u.name AS faculty_name, u.email AS faculty_email, l.status, l.created_at FROM faculty_student_links l JOIN users u ON u.id=l.faculty_id WHERE l.student_id=? AND l.status IN ('pending', 'accepted') ORDER BY l.id DESC", (session["user_id"],))
    elif current_session_role() == "faculty":
        c.execute("SELECT l.id, u.name AS student_name, u.email AS student_email, l.status, l.created_at FROM faculty_student_links l JOIN users u ON u.id=l.student_id WHERE l.faculty_id=? ORDER BY l.id DESC", (session["user_id"],))
    else:
        conn.close()
        return jsonify({"error": "Student or faculty access only"}), 403
    rows = [dict(row) for row in c.fetchall()]
    conn.close()
    return jsonify(rows)


@app.route("/api/faculty/link-requests/<int:link_id>", methods=["POST"])
def respond_to_faculty_link(link_id):
    if not require_role("student"):
        return jsonify({"error": "Student access only"}), 403
    data = request.get_json(silent=True) or {}
    status = data.get("status")
    if status not in {"accepted", "declined"}:
        return jsonify({"error": "Status must be accepted or declined"}), 400
    conn = get_conn()
    c = conn.cursor()
    c.execute("UPDATE faculty_student_links SET status=? WHERE id=? AND student_id=? AND status='pending'", (status, link_id, session["user_id"]))
    changed = c.rowcount
    conn.commit()
    conn.close()
    return (jsonify({"message": "Access request updated"}), 200) if changed else (jsonify({"error": "Request not found"}), 404)


@app.route("/api/faculty/links/<int:link_id>", methods=["DELETE"])
def revoke_faculty_access(link_id):
    if not require_role("student"):
        return jsonify({"error": "Student access only"}), 403
    conn = get_conn()
    c = conn.cursor()
    c.execute("DELETE FROM faculty_student_links WHERE id=? AND student_id=? AND status IN ('pending', 'accepted')", (link_id, session["user_id"]))
    changed = c.rowcount
    conn.commit()
    conn.close()
    return (jsonify({"message": "Faculty access revoked"}), 200) if changed else (jsonify({"error": "Access link not found"}), 404)


def linked_student_ids(c, faculty_id):
    c.execute("SELECT student_id FROM faculty_student_links WHERE faculty_id=? AND status='accepted'", (faculty_id,))
    return [row[0] for row in c.fetchall()]


@app.route("/api/faculty/students", methods=["GET"])
def faculty_students():
    if not require_role("faculty"):
        return jsonify({"error": "Faculty access only"}), 403
    conn = get_conn()
    c = conn.cursor()
    ids = linked_student_ids(c, session["user_id"])
    students = []
    for student_id in ids:
        c.execute("SELECT id, name, email FROM users WHERE id=? AND role='student'", (student_id,))
        user = c.fetchone()
        if not user:
            continue
        skill_map = student_skill_map(student_id)
        average = round(sum(item["level"] for item in skill_map.values()) / len(skill_map), 1) if skill_map else 0
        c.execute("SELECT COUNT(*) FROM quiz_results WHERE user_id=?", (student_id,))
        assessment_count = c.fetchone()[0]
        students.append({"id": user[0], "name": user[1], "email": user[2], "avg_level": average,
                         "skill_count": len(skill_map), "assessment_count": assessment_count,
                         "skills": [{"skill_name": item["name"], "level": round(item["level"], 1), "verified": item["verified"]} for item in skill_map.values()]})
    conn.close()
    students.sort(key=lambda row: (row["avg_level"], row["name"].lower()), reverse=True)
    return jsonify({"students": students, "pending_requests": _faculty_pending_count(session["user_id"])})


def _faculty_pending_count(faculty_id):
    conn = get_conn()
    c = conn.cursor()
    c.execute("SELECT COUNT(*) FROM faculty_student_links WHERE faculty_id=? AND status='pending'", (faculty_id,))
    count = c.fetchone()[0]
    conn.close()
    return count


@app.route("/api/faculty/students/<int:student_id>", methods=["GET"])
def faculty_student_detail(student_id):
    if not require_role("faculty"):
        return jsonify({"error": "Faculty access only"}), 403
    conn = get_conn()
    c = conn.cursor()
    c.execute("SELECT 1 FROM faculty_student_links WHERE faculty_id=? AND student_id=? AND status='accepted'", (session["user_id"], student_id))
    if not c.fetchone():
        conn.close()
        return jsonify({"error": "Student has not granted access"}), 403
    c.execute("SELECT id, name, email FROM users WHERE id=? AND role='student'", (student_id,))
    student = c.fetchone()
    c.execute("SELECT department, academic_year, career_goal, bio FROM student_profiles WHERE user_id=?", (student_id,))
    profile = c.fetchone()
    c.execute("SELECT skill_name, score, total, taken_at FROM quiz_results WHERE user_id=? ORDER BY id DESC LIMIT 20", (student_id,))
    assessments = [dict(row) for row in c.fetchall()]
    c.execute("SELECT item_type, title, description, url, issuer FROM portfolio_items WHERE user_id=? ORDER BY id DESC", (student_id,))
    items = [dict(row) for row in c.fetchall()]
    conn.close()
    if not student:
        return jsonify({"error": "Student not found"}), 404
    insights = _career_payload(student_id)
    skills = student_skill_map(student_id)
    return jsonify({"id": student[0], "name": student[1], "email": student[2],
                    "profile": dict(profile) if profile else {},
                    "skills": [{"skill_name": item["name"], "level": round(item["level"], 1), "verified": item["verified"]} for item in skills.values()],
                    "assessments": assessments, "portfolio": items, "career": insights})


def _career_payload(student_id):
    skills = student_skill_map(student_id)
    results = []
    for role, requirements in CAREER_ROLES.items():
        fit = []
        gaps = []
        for name, target in requirements.items():
            current = skills.get(normalize_skill_name(name))
            level = current["level"] if current else 0
            fit.append(min(100, level / target * 100) if target else 100)
            if level < target:
                gaps.append({"skill": name, "current": round(level, 1), "target": target, "gap": round(target-level, 1)})
        results.append({"role": role, "match_score": round(sum(fit)/len(fit), 1), "gaps": gaps})
    results.sort(key=lambda row: row["match_score"], reverse=True)
    return results


@app.route("/api/faculty/analytics", methods=["GET"])
def faculty_analytics():
    if not require_role("faculty"):
        return jsonify({"error": "Faculty access only"}), 403
    conn = get_conn()
    c = conn.cursor()
    ids = linked_student_ids(c, session["user_id"])
    students = []
    skill_totals = {}
    assessment_scores = []
    for student_id in ids:
        c.execute("SELECT id, name FROM users WHERE id=? AND role='student'", (student_id,))
        user = c.fetchone()
        if not user:
            continue
        skills = student_skill_map(student_id)
        avg = sum(row["level"] for row in skills.values()) / len(skills) if skills else 0
        students.append({"id": user[0], "name": user[1], "average": avg, "assessment_count": 0})
        for key, row in skills.items():
            entry = skill_totals.setdefault(key, {"skill": row["name"], "sum": 0.0, "students": 0, "below_40": 0})
            entry["sum"] += row["level"]
            entry["students"] += 1
            entry["below_40"] += int(row["level"] < 40)
        c.execute("SELECT score FROM quiz_results WHERE user_id=?", (student_id,))
        scores = [float(row[0]) for row in c.fetchall()]
        assessment_scores.extend(scores)
        students[-1]["assessment_count"] = len(scores)
    c.execute("SELECT COUNT(*) FROM faculty_student_links WHERE faculty_id=? AND status='pending'", (session["user_id"],))
    pending = c.fetchone()[0]
    conn.close()
    count = len(students)
    averages = [row["average"] for row in students]
    skills = [{"skill": row["skill"], "average": round(row["sum"]/row["students"], 1),
               "students": row["students"], "below_40": row["below_40"]} for row in skill_totals.values()]
    skills.sort(key=lambda row: row["below_40"], reverse=True)
    assessed = sum(bool(row["assessment_count"]) for row in students)
    return jsonify({"student_count": count, "assessed_count": assessed,
                    "average_skill_level": round(sum(averages)/count, 1) if count else 0,
                    "average_assessment_score": round(sum(assessment_scores)/len(assessment_scores), 1) if assessment_scores else 0,
                    "top_score": max(assessment_scores) if assessment_scores else 0,
                    "needs_attention": sum(row["average"] < 40 for row in students),
                    "pending_requests": pending, "skill_gaps": skills, "students": students})


# ---------------- APPLICATION HISTORY AND COMPANY APPLICANTS ----------------
@app.route("/api/applications", methods=["GET"])
def application_history():
    if not require_role("student"):
        return jsonify({"error": "Student access only"}), 403
    conn = get_conn()
    c = conn.cursor()
    c.execute("SELECT a.id, a.applied_at, o.id AS opportunity_id, o.title, o.description, u.name AS company FROM applications a JOIN opportunities o ON o.id=a.opportunity_id JOIN users u ON u.id=o.company_id WHERE a.user_id=? ORDER BY a.id DESC", (session["user_id"],))
    rows = [dict(row) for row in c.fetchall()]
    conn.close()
    return jsonify(rows)


@app.route("/api/company/applications", methods=["GET"])
def company_applications():
    if not require_role("company"):
        return jsonify({"error": "Company access only"}), 403
    conn = get_conn()
    c = conn.cursor()
    c.execute("SELECT a.id, a.applied_at, o.title, u.id AS student_id, u.name AS student_name, u.email AS student_email FROM applications a JOIN opportunities o ON o.id=a.opportunity_id JOIN users u ON u.id=a.user_id WHERE o.company_id=? ORDER BY a.id DESC", (session["user_id"],))
    rows = [dict(row) for row in c.fetchall()]
    conn.close()
    for row in rows:
        row["skills"] = [{"skill_name": skill["name"], "level": round(skill["level"], 1), "verified": skill["verified"]} for skill in student_skill_map(row["student_id"]).values()]
    return jsonify(rows)

# Uvicorn expects ASGI, while Flask exposes WSGI. Keep the Flask object for
# its built-in server and adapt it for Uvicorn.
flask_app = app
init_db()
app = WsgiToAsgi(flask_app)

# ---------------- RUN ----------------
if __name__ == "__main__":
    flask_app.run(host="127.0.0.1", port=8000, debug=True)

