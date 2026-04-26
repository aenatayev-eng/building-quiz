import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const rootDir = process.cwd();
const htmlPath = path.join(rootDir, "index.html");
const dataDir = path.join(rootDir, "data");
const imagesDir = path.join(rootDir, "public", "question-images");

const html = fs.readFileSync(htmlPath, "utf8");
const scriptMatch = html.match(/<script>([\s\S]*)<\/script>/);

if (!scriptMatch) {
  throw new Error("Could not find inline script in index.html");
}

const script = scriptMatch[1];
const questionsMatch = script.match(/const QUESTIONS = ([\s\S]*?);\nconst IMAGES = /);
const imagesMatch = script.match(/const IMAGES = ([\s\S]*?);\nconst LETTERS = /);

if (!questionsMatch || !imagesMatch) {
  throw new Error("Could not extract QUESTIONS or IMAGES from index.html");
}

const sandbox = {};
const questions = vm.runInNewContext(`(${questionsMatch[1]})`, sandbox);
const images = vm.runInNewContext(`(${imagesMatch[1]})`, sandbox);

fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(imagesDir, { recursive: true });

const categoryNames = {
  theory: "תורת המקצוע",
  safety: "בטיחות",
  new: "שאלות עדכניות",
};

const answerKeys = ["א", "ב", "ג", "ד"];
const imageRefs = new Map();

for (const [imageKey, dataUrl] of Object.entries(images)) {
  const match = dataUrl.match(/^data:image\/([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error(`Unsupported image data for ${imageKey}`);
  }

  const ext = match[1] === "jpeg" ? "jpg" : match[1];
  const filename = `${imageKey}.${ext}`;
  fs.writeFileSync(path.join(imagesDir, filename), Buffer.from(match[2], "base64"));
  imageRefs.set(imageKey, `/question-images/${filename}`);
}

const normalizedQuestions = questions.map((question, index) => {
  const correctKey = Number.isInteger(question.c) ? answerKeys[question.c] : null;
  const answers = Array.isArray(question.a)
    ? question.a.map((text, answerIndex) => ({
        key: answerKeys[answerIndex] ?? String(answerIndex + 1),
        text: String(text ?? ""),
      }))
    : [];

  const reviewReasons = [];
  if (!question.q) reviewReasons.push("חסר טקסט שאלה");
  if (answers.length !== 4) reviewReasons.push(`מספר תשובות לא תקין: ${answers.length}`);
  if (!correctKey) reviewReasons.push("לא זוהתה תשובה נכונה בוודאות");
  if (question.img && !imageRefs.has(question.img)) {
    reviewReasons.push(`חסרה תמונה עבור ${question.img}`);
  }

  const uniqueAnswers = new Set(answers.map((answer) => answer.text.trim()).filter(Boolean));
  if (uniqueAnswers.size !== answers.length) reviewReasons.push("יש כפילות בין תשובות");

  return {
    id: index + 1,
    sourceId: question.n,
    category: categoryNames[question.t] ?? question.t ?? "",
    type: question.t ?? "",
    question: String(question.q ?? ""),
    answers,
    correctAnswer: correctKey,
    explanation: String(question.e ?? ""),
    explanationFormat: question.e ? "html" : "",
    image: question.img ? imageRefs.get(question.img) ?? null : null,
    source: question.n ? `${categoryNames[question.t] ?? question.t ?? ""} #${question.n}` : "",
    needsReview: reviewReasons.length > 0,
    ...(reviewReasons.length > 0 ? { reviewReason: reviewReasons.join("; ") } : {}),
  };
});

const report = {
  totalQuestions: normalizedQuestions.length,
  validQuestions: normalizedQuestions.filter((question) => !question.needsReview).length,
  needsReview: normalizedQuestions.filter((question) => question.needsReview).length,
  imageCount: imageRefs.size,
  categories: normalizedQuestions.reduce((acc, question) => {
    acc[question.category] = (acc[question.category] ?? 0) + 1;
    return acc;
  }, {}),
  reviewItems: normalizedQuestions
    .filter((question) => question.needsReview)
    .map((question) => ({
      id: question.id,
      source: question.source,
      reason: question.reviewReason,
    })),
};

fs.writeFileSync(
  path.join(dataDir, "questions.json"),
  `${JSON.stringify(normalizedQuestions, null, 2)}\n`,
);
fs.writeFileSync(
  path.join(dataDir, "extraction-report.json"),
  `${JSON.stringify(report, null, 2)}\n`,
);

console.log(JSON.stringify(report, null, 2));
