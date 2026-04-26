"use client";

import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  ListChecks,
  RefreshCcw,
  RotateCcw,
  Shuffle,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { AnswerKey, Question } from "./types";

type SessionKind =
  | "full-profession"
  | "full-safety"
  | "full-updated"
  | "full-mixed"
  | "random-profession"
  | "random-safety"
  | "random-mixed";

type AnswerRecord = {
  selected: AnswerKey;
  isCorrect: boolean;
};

type SessionConfig = {
  kind: SessionKind;
  title: string;
  subtitle: string;
  category?: string;
  types?: string[];
  randomCount?: number;
};

const PROFESSION = "תורת המקצוע";
const SAFETY = "בטיחות";
const UPDATED = "שאלות עדכניות";
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

const SESSION_CONFIGS: Record<SessionKind, SessionConfig> = {
  "full-profession": {
    kind: "full-profession",
    title: PROFESSION,
    subtitle: "מאגר מלא",
    category: PROFESSION,
  },
  "full-safety": {
    kind: "full-safety",
    title: "בטיחות",
    subtitle: "מאגר מלא",
    category: SAFETY,
  },
  "full-updated": {
    kind: "full-updated",
    title: UPDATED,
    subtitle: "מאגר מלא",
    category: UPDATED,
  },
  "full-mixed": {
    kind: "full-mixed",
    title: "מבחן מעורבב",
    subtitle: "תורת המקצוע ובטיחות",
    types: ["theory", "safety"],
  },
  "random-profession": {
    kind: "random-profession",
    title: PROFESSION,
    subtitle: "50 שאלות אקראיות",
    category: PROFESSION,
    randomCount: 50,
  },
  "random-safety": {
    kind: "random-safety",
    title: "בטיחות",
    subtitle: "50 שאלות אקראיות",
    category: SAFETY,
    randomCount: 50,
  },
  "random-mixed": {
    kind: "random-mixed",
    title: "מעורבב",
    subtitle: "50 שאלות אקראיות",
    types: ["theory", "safety"],
    randomCount: 50,
  },
};

function isReadyQuestion(question: Question) {
  return (
    !question.needsReview &&
    question.correctAnswer !== null &&
    question.question.trim().length > 0 &&
    question.answers.length === 4 &&
    question.answers.every((answer) => answer.key && answer.text.trim().length > 0)
  );
}

function shuffleQuestions(questions: Question[]) {
  const shuffled = [...questions];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
  }

  return shuffled;
}

function accuracy(correct: number, answered: number) {
  if (answered === 0) {
    return "-";
  }

  return `${Math.round((correct / answered) * 100)}%`;
}

function formatNumber(value: number) {
  return value.toLocaleString("he-IL");
}

export default function QuizApp({ questions }: { questions: Question[] }) {
  const readyQuestions = useMemo(() => questions.filter(isReadyQuestion), [questions]);
  const professionQuestions = useMemo(
    () => readyQuestions.filter((question) => question.category === PROFESSION),
    [readyQuestions],
  );
  const safetyQuestions = useMemo(
    () => readyQuestions.filter((question) => question.category === SAFETY),
    [readyQuestions],
  );
  const updatedQuestions = useMemo(
    () => readyQuestions.filter((question) => question.category === UPDATED),
    [readyQuestions],
  );
  const mixedQuestions = useMemo(
    () => readyQuestions.filter((question) => question.type === "theory" || question.type === "safety"),
    [readyQuestions],
  );

  const [sessionKind, setSessionKind] = useState<SessionKind>("full-profession");
  const [sessionIds, setSessionIds] = useState<number[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answersById, setAnswersById] = useState<Record<number, AnswerRecord>>({});
  const [finished, setFinished] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  const questionById = useMemo(() => new Map(readyQuestions.map((question) => [question.id, question])), [
    readyQuestions,
  ]);
  const sessionQuestions = useMemo(
    () => sessionIds.map((id) => questionById.get(id)).filter((question): question is Question => Boolean(question)),
    [questionById, sessionIds],
  );
  const currentQuestion = sessionQuestions[currentIndex] ?? null;
  const currentRecord = currentQuestion ? answersById[currentQuestion.id] : undefined;
  const selectedAnswer = currentRecord?.selected ?? null;
  const isAnswered = Boolean(currentRecord);
  const isCorrect = Boolean(currentRecord?.isCorrect);
  const answeredCount = sessionQuestions.filter((question) => answersById[question.id]).length;
  const correctCount = sessionQuestions.filter((question) => answersById[question.id]?.isCorrect).length;
  const wrongCount = answeredCount - correctCount;
  const progressValue = sessionQuestions.length ? Math.round((answeredCount / sessionQuestions.length) * 100) : 0;
  const activeConfig = SESSION_CONFIGS[sessionKind];
  const correctAnswerText = currentQuestion
    ? currentQuestion.answers.find((answer) => answer.key === currentQuestion.correctAnswer)?.text
    : "";

  function buildQuestionPool(kind: SessionKind) {
    const config = SESSION_CONFIGS[kind];
    let pool = readyQuestions;

    if (config.category) {
      pool = pool.filter((question) => question.category === config.category);
    }

    if (config.types) {
      pool = pool.filter((question) => question.type && config.types?.includes(question.type));
    }

    if (config.randomCount) {
      return shuffleQuestions(pool).slice(0, Math.min(config.randomCount, pool.length));
    }

    return pool;
  }

  function startSession(kind: SessionKind) {
    const pool = buildQuestionPool(kind);
    setSessionKind(kind);
    setSessionIds(pool.map((question) => question.id));
    setCurrentIndex(0);
    setAnswersById({});
    setFinished(false);
  }

  function handleAnswer(key: AnswerKey) {
    if (!currentQuestion || currentRecord) {
      return;
    }

    const answerIsCorrect = key === currentQuestion.correctAnswer;
    setAnswersById((previous) => ({
      ...previous,
      [currentQuestion.id]: {
        selected: key,
        isCorrect: answerIsCorrect,
      },
    }));
  }

  function handleNext() {
    if (currentIndex + 1 >= sessionQuestions.length) {
      setFinished(true);
      return;
    }

    setCurrentIndex((value) => value + 1);
  }

  function handlePrevious() {
    if (finished) {
      setFinished(false);
      setCurrentIndex(Math.max(sessionQuestions.length - 1, 0));
      return;
    }

    setCurrentIndex((value) => Math.max(value - 1, 0));
  }

  function handleJump(index: number) {
    setFinished(false);
    setCurrentIndex(index);
  }

  function handleReset() {
    startSession(sessionKind);
  }

  function handleShuffle() {
    const nextKind = activeConfig.randomCount ? sessionKind : "random-mixed";
    startSession(nextKind);
  }

  useEffect(() => {
    setSessionIds(buildQuestionPool("full-profession").map((question) => question.id));
    setIsMounted(true);
    // The first load must be based on the static defaults only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-block">
          <h1>מאגר שאלות</h1>
          <p>מנהלי עבודה בבנייה הנדסית</p>
        </div>

        <nav className="sidebar-section" aria-label="מאגר מלא">
          <span className="section-label">מאגר מלא</span>
          <button
            className={`sidebar-item ${sessionKind === "full-profession" ? "active" : ""}`}
            onClick={() => startSession("full-profession")}
            type="button"
          >
            <span>{PROFESSION}</span>
            <strong>{formatNumber(professionQuestions.length)}</strong>
          </button>
          <button
            className={`sidebar-item ${sessionKind === "full-safety" ? "active" : ""}`}
            onClick={() => startSession("full-safety")}
            type="button"
          >
            <span>בטיחות</span>
            <strong>{formatNumber(safetyQuestions.length)}</strong>
          </button>
          <button
            className={`sidebar-item ${sessionKind === "full-mixed" ? "active" : ""}`}
            onClick={() => startSession("full-mixed")}
            type="button"
          >
            <span>מבחן מעורבב</span>
            <strong>{formatNumber(mixedQuestions.length)}</strong>
          </button>
          <button
            className={`sidebar-item ${sessionKind === "full-updated" ? "active" : ""}`}
            onClick={() => startSession("full-updated")}
            type="button"
          >
            <span>{UPDATED}</span>
            <strong>{formatNumber(updatedQuestions.length)}</strong>
          </button>
        </nav>

        <nav className="sidebar-section" aria-label="שאלות אקראיות">
          <span className="section-label">50 שאלות אקראיות</span>
          <button
            className={`sidebar-item ${sessionKind === "random-profession" ? "active" : ""}`}
            onClick={() => startSession("random-profession")}
            type="button"
          >
            <span>50 - {PROFESSION}</span>
            <strong>50</strong>
          </button>
          <button
            className={`sidebar-item ${sessionKind === "random-safety" ? "active" : ""}`}
            onClick={() => startSession("random-safety")}
            type="button"
          >
            <span>50 - בטיחות</span>
            <strong>50</strong>
          </button>
          <button
            className={`sidebar-item ${sessionKind === "random-mixed" ? "active" : ""}`}
            onClick={() => startSession("random-mixed")}
            type="button"
          >
            <span>50 - מעורבב</span>
            <strong>50</strong>
          </button>
        </nav>

        <section className="statistics-box" aria-label="סטטיסטיקה">
          <span className="section-label">סטטיסטיקה</span>
          <dl>
            <div>
              <dt>ענית:</dt>
              <dd>{formatNumber(answeredCount)}</dd>
            </div>
            <div>
              <dt>נכון:</dt>
              <dd className="good">{formatNumber(correctCount)}</dd>
            </div>
            <div>
              <dt>שגוי:</dt>
              <dd className="bad">{formatNumber(wrongCount)}</dd>
            </div>
            <div>
              <dt>דיוק:</dt>
              <dd>{accuracy(correctCount, answeredCount)}</dd>
            </div>
          </dl>
        </section>
      </aside>

      <section className="workspace">
        <header className="workspace-header">
          <div>
            <h2>{activeConfig.title}</h2>
            <p>
              שאלה {sessionQuestions.length && !finished ? currentIndex + 1 : Math.min(currentIndex + 1, sessionQuestions.length)} מתוך{" "}
              {formatNumber(sessionQuestions.length)} | ענית על {formatNumber(answeredCount)}
            </p>
          </div>

          <div className="header-actions">
            <button className="soft-button" onClick={handleReset} type="button">
              <RefreshCcw aria-hidden="true" />
              איפוס
            </button>
            <button className="accent-button" onClick={handleShuffle} type="button">
              <Shuffle aria-hidden="true" />
              ערבוב מחדש
            </button>
          </div>
        </header>

        <section className="question-map-card" aria-label="מפת שאלות">
          <div className="map-progress">
            <span>{activeConfig.subtitle}</span>
            <strong>{progressValue}%</strong>
          </div>
          <div className="map-track" aria-hidden="true">
            <div style={{ width: `${progressValue}%` }} />
          </div>
          <div className="question-map">
            {sessionQuestions.map((question, index) => {
              const record = answersById[question.id];
              const state = record?.isCorrect ? "correct" : record ? "wrong" : "";
              const isCurrent = !finished && index === currentIndex;

              return (
                <button
                  aria-label={`שאלה ${index + 1}`}
                  className={`question-number ${state} ${isCurrent ? "current" : ""}`}
                  key={`${question.id}-${index}`}
                  onClick={() => handleJump(index)}
                  type="button"
                >
                  {index + 1}
                </button>
              );
            })}
          </div>
        </section>

        {!isMounted ? <div className="empty-state">טוען שאלות...</div> : null}

        {isMounted && sessionQuestions.length === 0 ? (
          <section className="empty-state">
            <CircleHelp aria-hidden="true" />
            <h3>לא נמצאו שאלות לתרגול</h3>
            <button className="accent-button" onClick={() => startSession("full-profession")} type="button">
              <ListChecks aria-hidden="true" />
              חזרה למאגר
            </button>
          </section>
        ) : null}

        {isMounted && finished && sessionQuestions.length > 0 ? (
          <section className="result-card">
            <div className="score-ring">
              <strong>{accuracy(correctCount, sessionQuestions.length)}</strong>
              <span>
                {correctCount} / {sessionQuestions.length}
              </span>
            </div>
            <h3>סיימת את התרגול</h3>
            <div className="result-actions">
              <button className="accent-button" onClick={handleReset} type="button">
                <RotateCcw aria-hidden="true" />
                התחלה מחדש
              </button>
            </div>
          </section>
        ) : null}

        {isMounted && currentQuestion && !finished ? (
          <article className="question-card">
            <div className="question-source">
              <span>שאלה {currentIndex + 1} מתוך {formatNumber(sessionQuestions.length)}</span>
              <span>{currentQuestion.source}</span>
            </div>

            {currentQuestion.image ? (
              <figure className="question-media">
                <img alt={currentQuestion.imageAlt || "תמונה מתוך השאלה"} src={`${BASE_PATH}${currentQuestion.image}`} />
              </figure>
            ) : null}

            <h3>{currentQuestion.question}</h3>

            <div className="answers-list">
              {currentQuestion.answers.map((answer) => {
                const isSelected = selectedAnswer === answer.key;
                const isRightAnswer = answer.key === currentQuestion.correctAnswer;
                const answerState = isAnswered
                  ? isRightAnswer
                    ? "correct"
                    : isSelected
                      ? "wrong"
                      : "muted"
                  : "";

                return (
                  <button
                    className={`answer-row ${answerState}`}
                    disabled={isAnswered}
                    key={answer.key}
                    onClick={() => handleAnswer(answer.key)}
                    type="button"
                  >
                    <span className="answer-key">{answer.key}</span>
                    <span className="answer-text">{answer.text}</span>
                    <span className="answer-state">
                      {isAnswered && isRightAnswer ? (
                        <>
                          <CheckCircle2 aria-hidden="true" />
                          <strong>התשובה הנכונה</strong>
                        </>
                      ) : null}
                      {isAnswered && isSelected && !isRightAnswer ? <XCircle aria-hidden="true" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>

            {isAnswered ? (
              <section className={`feedback-card ${isCorrect ? "success" : "error"}`}>
                <div className="feedback-title">
                  {isCorrect ? <CheckCircle2 aria-hidden="true" /> : <XCircle aria-hidden="true" />}
                  <strong>{isCorrect ? "כל הכבוד - תשובה נכונה!" : "תשובה שגויה"}</strong>
                </div>
                {correctAnswerText ? (
                  <p className="correct-answer-line">
                    תשובה נכונה: ({currentQuestion.correctAnswer}) {correctAnswerText}
                  </p>
                ) : null}
                {currentQuestion.explanation ? (
                  <div className="explanation-text">
                    <strong>הסבר:</strong>
                    {currentQuestion.explanationFormat === "html" ? (
                      <div
                        className="explanation-html"
                        dangerouslySetInnerHTML={{ __html: currentQuestion.explanation }}
                      />
                    ) : (
                      <p>{currentQuestion.explanation}</p>
                    )}
                  </div>
                ) : (
                  <p className="missing-explanation">לא נמצא הסבר בקובץ לשאלה הזו.</p>
                )}
              </section>
            ) : null}

            <footer className="question-actions">
              <button className="soft-button" disabled={currentIndex === 0 && !finished} onClick={handlePrevious} type="button">
                <ChevronRight aria-hidden="true" />
                הקודמת
              </button>
              <span>
                {currentIndex + 1} / {sessionQuestions.length}
              </span>
              <button className="accent-button" onClick={handleNext} type="button">
                {currentIndex + 1 >= sessionQuestions.length ? "סיום" : "הבאה"}
                <ChevronLeft aria-hidden="true" />
              </button>
            </footer>
          </article>
        ) : null}
      </section>
    </main>
  );
}
