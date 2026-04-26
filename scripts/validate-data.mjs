import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const questionsPath = path.join(rootDir, "data", "questions.json");
const reportPath = path.join(rootDir, "data", "validation-report.json");
const allowedAnswerKeys = new Set(["א", "ב", "ג", "ד"]);

const questions = JSON.parse(fs.readFileSync(questionsPath, "utf8"));
const problems = [];
const blockingProblems = [];

function addProblem(question, reason) {
  const problem = {
    id: question?.id ?? null,
    reason,
    needsReview: Boolean(question?.needsReview),
  };

  problems.push(problem);

  if (!problem.needsReview) {
    blockingProblems.push(problem);
  }
}

for (const question of questions) {
  const prefix = `שאלה ${question.id ?? "ללא ID"}`;

  if (!Number.isInteger(question.id)) {
    addProblem(question, "חסר ID תקין");
  }

  if (!String(question.question ?? "").trim()) {
    addProblem(question, "חסר טקסט שאלה");
  }

  if (!Array.isArray(question.answers) || question.answers.length !== 4) {
    addProblem(question, `${prefix}: מספר תשובות לא תקין`);
    continue;
  }

  for (const answer of question.answers) {
    if (!allowedAnswerKeys.has(answer.key) || !String(answer.text ?? "").trim()) {
      addProblem(question, `${prefix}: תשובה עם key או טקסט חסרים`);
    }
  }

  if (!allowedAnswerKeys.has(question.correctAnswer)) {
    addProblem(question, `${prefix}: correctAnswer אינו אחת מהאפשרויות א, ב, ג, ד`);
  }

  const normalizedAnswers = question.answers.map((answer) => String(answer.text ?? "").trim());
  if (new Set(normalizedAnswers).size !== normalizedAnswers.length) {
    addProblem(question, `${prefix}: יש כפילות בין תשובות`);
  }

  if (question.image) {
    const imagePath = path.join(rootDir, "public", question.image.replace(/^\//, ""));
    if (!fs.existsSync(imagePath)) {
      addProblem(question, `${prefix}: חסר קובץ תמונה ${question.image}`);
    }
  }
}

const report = {
  totalQuestions: questions.length,
  validQuestions: questions.filter((question) => !question.needsReview).length,
  needsReview: questions.filter((question) => question.needsReview).length,
  blockingProblems: blockingProblems.length,
  problems,
};

fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));

if (blockingProblems.length > 0) {
  process.exitCode = 1;
}
