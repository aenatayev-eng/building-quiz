"use client";

import { useEffect, useMemo, useState } from "react";
import type { Question } from "./types";

type Mode =
  | "theory"
  | "safety"
  | "mixed"
  | "new"
  | "rand50-theory"
  | "rand50-safety"
  | "rand50-mixed";

const LETTERS = ["א", "ב", "ג", "ד"] as const;
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

function isReadyQuestion(question: Question) {
  return (
    !question.needsReview &&
    question.correctAnswer !== null &&
    question.question.trim().length > 0 &&
    question.answers.length === 4 &&
    question.answers.every((answer) => answer.key && answer.text.trim().length > 0)
  );
}

function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[randomIndex]] = [copy[randomIndex], copy[index]];
  }
  return copy;
}

function formatNumber(value: number) {
  return value.toLocaleString("he-IL");
}

function modeTitle(mode: Mode | null) {
  const titles: Record<Mode, string> = {
    theory: "תורת המקצוע",
    safety: "בטיחות",
    mixed: "מבחן מעורבב",
    new: "שאלות עדכני תורת המקצוע",
    "rand50-theory": "50 שאלות אקראיות - תורת המקצוע",
    "rand50-safety": "50 שאלות אקראיות - בטיחות",
    "rand50-mixed": "50 שאלות אקראיות - מעורבב",
  };

  return mode ? titles[mode] : "";
}

function sourceName(question: Question) {
  if (question.type === "theory") return "תורת המקצוע";
  if (question.type === "safety") return "בטיחות";
  if (question.type === "new") return "עדכני";
  return question.category || question.type || "";
}

function correctIndex(question: Question) {
  return question.answers.findIndex((answer) => answer.key === question.correctAnswer);
}

export default function QuizApp({ questions }: { questions: Question[] }) {
  const readyQuestions = useMemo(() => questions.filter(isReadyQuestion), [questions]);
  const theoryQuestions = useMemo(
    () => readyQuestions.filter((question) => question.type === "theory"),
    [readyQuestions],
  );
  const safetyQuestions = useMemo(
    () => readyQuestions.filter((question) => question.type === "safety"),
    [readyQuestions],
  );
  const updatedQuestions = useMemo(
    () => readyQuestions.filter((question) => question.type === "new"),
    [readyQuestions],
  );

  const [mode, setMode] = useState<Mode | null>(null);
  const [queue, setQueue] = useState<Question[]>([]);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const currentQuestion = queue[current] ?? null;
  const selected = current in answers ? answers[current] : null;
  const answered = selected !== null;
  const correct = currentQuestion ? correctIndex(currentQuestion) : -1;
  const answeredCount = Object.keys(answers).length;
  const correctCount = queue.reduce((count, question, index) => {
    return answers[index] === correctIndex(question) ? count + 1 : count;
  }, 0);
  const wrongCount = answeredCount - correctCount;
  const progress = queue.length ? (answeredCount / queue.length) * 100 : 0;

  function buildQueue(nextMode: Mode) {
    let pool: Question[] = [];

    if (nextMode === "theory" || nextMode === "rand50-theory") {
      pool = theoryQuestions;
    } else if (nextMode === "safety" || nextMode === "rand50-safety") {
      pool = safetyQuestions;
    } else if (nextMode === "new") {
      pool = updatedQuestions;
    } else if (nextMode === "mixed" || nextMode === "rand50-mixed") {
      pool = readyQuestions.filter((question) => question.type === "theory" || question.type === "safety");
    } else {
      pool = readyQuestions;
    }

    if (nextMode.startsWith("rand50-")) {
      return shuffle(pool).slice(0, 50);
    }

    if (nextMode === "mixed") {
      return shuffle(pool);
    }

    return pool;
  }

  function startMode(nextMode: Mode) {
    setMode(nextMode);
    setQueue(buildQueue(nextMode));
    setCurrent(0);
    setAnswers({});
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function reshuffle() {
    if (!mode) return;
    setQueue(buildQueue(mode));
    setCurrent(0);
    setAnswers({});
  }

  function reset() {
    if (!mode) return;
    if (!window.confirm("לאפס את כל התשובות?")) return;
    setQueue(buildQueue(mode));
    setCurrent(0);
    setAnswers({});
  }

  function pickAnswer(index: number) {
    if (answered) return;
    setAnswers((previous) => ({ ...previous, [current]: index }));
  }

  function nextQuestion() {
    setCurrent((value) => Math.min(value + 1, queue.length - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function previousQuestion() {
    setCurrent((value) => Math.max(value - 1, 0));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function jumpTo(index: number) {
    setCurrent(index);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!mode) return;
      if (event.key === "ArrowRight") previousQuestion();
      if (event.key === "ArrowLeft") nextQuestion();
      if (["1", "2", "3", "4"].includes(event.key)) pickAnswer(Number(event.key) - 1);
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  });

  return (
    <>
      <div className="mobile-topbar">
        <button
          aria-label="פתח תפריט"
          className="hamburger"
          onClick={() => setSidebarOpen(true)}
          type="button"
        >
          ☰
        </button>
        <div className="brand">
          מאגר שאלות
          <span className="sub">מנהלי עבודה בבנייה הנדסית</span>
        </div>
      </div>

      <button
        aria-label="סגור תפריט"
        className={`mobile-overlay ${sidebarOpen ? "show" : ""}`}
        onClick={() => setSidebarOpen(false)}
        type="button"
      />

      <div className="app">
        <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
          <h1>מאגר שאלות</h1>
          <div className="subtitle">מנהלי עבודה בבנייה הנדסית</div>

          <div className="tab-group">
            <div className="tab-group-title">מאגר מלא</div>
            <button className={`tab ${mode === "theory" ? "active" : ""}`} onClick={() => startMode("theory")} type="button">
              <span>תורת המקצוע</span>
              <span className="tab-count">{formatNumber(theoryQuestions.length)}</span>
            </button>
            <button className={`tab ${mode === "safety" ? "active" : ""}`} onClick={() => startMode("safety")} type="button">
              <span>בטיחות</span>
              <span className="tab-count">{formatNumber(safetyQuestions.length)}</span>
            </button>
            <button className={`tab ${mode === "mixed" ? "active" : ""}`} onClick={() => startMode("mixed")} type="button">
              <span>מבחן מעורבב</span>
              <span className="tab-count">{formatNumber(theoryQuestions.length + safetyQuestions.length)}</span>
            </button>
          </div>

          <div className="tab-group">
            <div className="tab-group-title">חדש — שאלות מעודכנות</div>
            <button className={`tab ${mode === "new" ? "active" : ""}`} onClick={() => startMode("new")} type="button">
              <span>שאלות עדכני תורת המקצוע</span>
              <span className="tab-count">{formatNumber(updatedQuestions.length)}</span>
            </button>
          </div>

          <div className="tab-group">
            <div className="tab-group-title">50 שאלות אקראיות</div>
            <button
              className={`tab ${mode === "rand50-theory" ? "active" : ""}`}
              onClick={() => startMode("rand50-theory")}
              type="button"
            >
              <span>50 - תורת המקצוע</span>
              <span className="tab-count">50</span>
            </button>
            <button
              className={`tab ${mode === "rand50-safety" ? "active" : ""}`}
              onClick={() => startMode("rand50-safety")}
              type="button"
            >
              <span>50 - בטיחות</span>
              <span className="tab-count">50</span>
            </button>
            <button
              className={`tab ${mode === "rand50-mixed" ? "active" : ""}`}
              onClick={() => startMode("rand50-mixed")}
              type="button"
            >
              <span>50 - מעורבב</span>
              <span className="tab-count">50</span>
            </button>
          </div>

          <div className="tab-group">
            <div className="tab-group-title">סטטיסטיקה</div>
            <div className="stats-panel">
              <div className="row">
                <span>ענית:</span>
                <strong>{formatNumber(answeredCount)}</strong>
              </div>
              <div className="row">
                <span>נכון:</span>
                <strong className="correct">{formatNumber(correctCount)}</strong>
              </div>
              <div className="row">
                <span>שגוי:</span>
                <strong className="wrong">{formatNumber(wrongCount)}</strong>
              </div>
              <div className="row">
                <span>דיוק:</span>
                <strong>{answeredCount ? `${Math.round((correctCount / answeredCount) * 100)}%` : "-"}</strong>
              </div>
            </div>
          </div>
        </aside>

        <main className="main">
          <div className="header">
            <div className="header-left">
              <h2>{modeTitle(mode)}</h2>
              {mode ? (
                <div className="progress">
                  שאלה {current + 1} מתוך {formatNumber(queue.length)} | ענית על {formatNumber(answeredCount)}
                </div>
              ) : null}
            </div>
            <div className="header-right">
              <button className="btn btn-warn" onClick={reshuffle} style={{ display: mode === "mixed" || mode?.startsWith("rand50-") ? "" : "none" }} type="button">
                ערבוב מחדש
              </button>
              <button className="btn btn-secondary" onClick={reset} type="button">
                איפוס
              </button>
            </div>
          </div>

          {mode ? (
            <>
              <div className="progress-bar">
                <div className="progress-bar-fill" style={{ width: `${progress}%` }} />
              </div>

              <div className="question-index">
                {queue.map((question, index) => {
                  const answer = answers[index];
                  const state =
                    answer === undefined ? "" : answer === correctIndex(question) ? "answered-correct" : "answered-wrong";

                  return (
                    <button
                      className={`qi-btn ${index === current ? "current" : ""} ${state}`}
                      key={`${question.id}-${index}`}
                      onClick={() => jumpTo(index)}
                      type="button"
                    >
                      {index + 1}
                    </button>
                  );
                })}
              </div>
            </>
          ) : null}

          {!mode ? (
            <div className="empty-state">
              <h3>בחר קטגוריה מהתפריט בצד</h3>
              <p>תוכל להתחיל את התרגול שלך כרגע.</p>
            </div>
          ) : null}

          {currentQuestion ? (
            <div className="card">
              <div className="q-number">
                שאלה {current + 1} מתוך {queue.length} · מקור: {sourceName(currentQuestion)} #{currentQuestion.sourceId}
              </div>

              {currentQuestion.image ? (
                <div className="q-image-wrap">
                  <img
                    alt={`שאלה ${currentQuestion.sourceId}`}
                    loading="lazy"
                    src={`${BASE_PATH}${currentQuestion.image}`}
                  />
                  <div className="q-image-caption">השאלה המקורית מהמקור — כולל דיאגרמה/טבלה/תכנית</div>
                </div>
              ) : null}

              <div className="q-text">{currentQuestion.question}</div>

              {currentQuestion.answers.map((answer, index) => {
                let className = "answer";
                if (answered) {
                  className += " disabled";
                  if (index === selected && selected === correct) className += " correct";
                  else if (index === selected && selected !== correct) className += " wrong";
                  else if (index === correct && selected !== correct) className += " reveal";
                }

                return (
                  <button className={className} key={answer.key} onClick={() => pickAnswer(index)} type="button">
                    <span className="answer-letter">{LETTERS[index]}</span>
                    <span className="answer-text">{answer.text}</span>
                  </button>
                );
              })}

              {answered ? (
                <div className={`explanation show ${selected === correct ? "correct-note" : "wrong-note"}`}>
                  {selected === correct ? (
                    <div className="explanation-title">✓ כל הכבוד - תשובה נכונה!</div>
                  ) : (
                    <>
                      <div className="explanation-title">✗ תשובה שגויה</div>
                      <div style={{ marginBottom: 10 }}>
                        בחרת ב-<strong>({LETTERS[selected]})</strong>: {currentQuestion.answers[selected].text}
                      </div>
                    </>
                  )}
                  <div dangerouslySetInnerHTML={{ __html: currentQuestion.explanation }} />
                </div>
              ) : null}
            </div>
          ) : null}

          {mode ? (
            <div className="nav-bar">
              <button className="btn btn-secondary" disabled={current <= 0} onClick={previousQuestion} type="button">
                ← הקודמת
              </button>
              <span>{queue.length ? `${current + 1} / ${queue.length}` : ""}</span>
              <button className="btn" disabled={current >= queue.length - 1} onClick={nextQuestion} type="button">
                הבאה →
              </button>
            </div>
          ) : null}
        </main>
      </div>
    </>
  );
}
