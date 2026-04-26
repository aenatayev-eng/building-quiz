import rawQuestions from "../data/questions.json";
import QuizApp from "./quiz-app";
import type { Question } from "./types";

const questions = rawQuestions as Question[];

export default function Home() {
  return <QuizApp questions={questions} />;
}
