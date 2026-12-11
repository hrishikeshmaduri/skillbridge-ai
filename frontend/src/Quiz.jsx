import { useEffect, useState } from "react";
import { apiGet, apiPost } from "./api";

export default function Quiz({ skillName, onDone, onCancel }) {
  const [quiz, setQuiz] = useState(null);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiGet("/quiz/" + encodeURIComponent(skillName))
      .then(setQuiz)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [skillName]);

  const chooseOption = (idx) => {
    const newAnswers = [...answers];
    newAnswers[current] = idx;
    setAnswers(newAnswers);
  };

  const nextQuestion = () => setCurrent(current + 1);
  const prevQuestion = () => setCurrent(current - 1);

  const submitQuiz = async () => {
    try {
      const answerMap = Object.fromEntries(answers.map((answer, index) => [String(index), answer]));
      const data = await apiPost(`/quiz/${encodeURIComponent(skillName)}/submit`, { answers: answerMap });
      setResult(data);
    } catch (e) {
      setError(e.message);
    }
  };

  const overlayStyle = {
    position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
    background: "rgba(0,0,0,0.6)",
    display: "flex", alignItems: "center", justifyContent: "center",
    fontFamily: "Arial, sans-serif", zIndex: 100,
  };
  const boxStyle = {
    background: "white", borderRadius: "16px", padding: "32px",
    width: "480px", maxWidth: "92%", color: "#333",
    boxShadow: "0 20px 60px rgba(0,0,0,0.4)",
  };

  return (
    <div style={overlayStyle}>
      <div style={boxStyle}>
        {error && (
          <div>
            <p style={{ color: "#b71c1c" }}>{error}</p>
            <button onClick={onCancel} style={{ padding: "10px 20px", borderRadius: "8px", border: "none", cursor: "pointer" }}>Close</button>
          </div>
        )}

        {loading && <p>Loading quiz... ⏳</p>}

        {result && !error && (
          <div style={{ textAlign: "center" }}>
            <h2>Quiz Complete! 🏁</h2>
            <div style={{ fontSize: "60px", margin: "16px 0" }}>
              {result.percentage >= 80 ? "🏆" : result.percentage >= 50 ? "👍" : "📚"}
            </div>
            <h1 style={{ color: "#764ba2" }}>{result.score} / {result.total}</h1>
            <p style={{ fontSize: "18px" }}>
              Your <b>{skillName}</b> level is now <b>{result.percentage}%</b> — verified by quiz! ✅
            </p>
            <button onClick={onDone} style={{
              padding: "12px 28px", borderRadius: "8px", border: "none",
              background: "#764ba2", color: "white", fontWeight: "bold",
              fontSize: "16px", cursor: "pointer", marginTop: "12px",
            }}>See My Updated Skills</button>
          </div>
        )}

        {quiz && !result && !error && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "12px" }}>
              <b style={{ color: "#764ba2" }}>{skillName} Quiz</b>
              <span>Question {current + 1} of {quiz.questions.length}</span>
            </div>
            <div style={{ background: "#eee", borderRadius: "6px", height: "8px", marginBottom: "20px", overflow: "hidden" }}>
              <div style={{
                width: ((current + 1) / quiz.questions.length * 100) + "%",
                height: "100%", background: "#764ba2", transition: "width 0.3s",
              }} />
            </div>
            <h3 style={{ minHeight: "50px" }}>{quiz.questions[current].question}</h3>

            {quiz.questions[current].options.map((opt, idx) => (
              <div key={idx} onClick={() => chooseOption(idx)} style={{
                padding: "12px 16px", borderRadius: "10px", marginBottom: "10px",
                border: answers[current] === idx ? "2px solid #764ba2" : "2px solid #ddd",
                background: answers[current] === idx ? "#f3e9fb" : "white",
                cursor: "pointer",
              }}>
                {String.fromCharCode(65 + idx)}. {opt}
              </div>
            ))}

            <div style={{ display: "flex", justifyContent: "space-between", marginTop: "18px" }}>
              <button onClick={onCancel} style={{
                padding: "10px 18px", borderRadius: "8px", border: "1px solid #ccc",
                background: "white", cursor: "pointer",
              }}>Cancel</button>
              <div style={{ display: "flex", gap: "8px" }}>
                {current > 0 && (
                  <button onClick={prevQuestion} style={{
                    padding: "10px 18px", borderRadius: "8px", border: "1px solid #ccc",
                    background: "white", cursor: "pointer",
                  }}>← Back</button>
                )}
                {current < quiz.questions.length - 1 ? (
                  <button onClick={nextQuestion} disabled={answers[current] === undefined} style={{
                    padding: "10px 22px", borderRadius: "8px", border: "none",
                    background: answers[current] !== undefined ? "#764ba2" : "#ccc",
                    color: "white", fontWeight: "bold", cursor: "pointer",
                  }}>Next →</button>
                ) : (
                  <button onClick={submitQuiz} disabled={answers[current] === undefined} style={{
                    padding: "10px 22px", borderRadius: "8px", border: "none",
                    background: answers[current] !== undefined ? "#43a047" : "#ccc",
                    color: "white", fontWeight: "bold", cursor: "pointer",
                  }}>Submit ✅</button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

