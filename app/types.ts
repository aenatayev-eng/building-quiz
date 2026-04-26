export type AnswerKey = "א" | "ב" | "ג" | "ד";

export type Answer = {
  key: AnswerKey;
  text: string;
};

export type Question = {
  id: number;
  sourceId?: number;
  category: string;
  type?: string;
  question: string;
  answers: Answer[];
  correctAnswer: AnswerKey | null;
  explanation: string;
  explanationFormat?: "html" | "";
  source: string;
  needsReview: boolean;
  image?: string;
  imageAlt?: string;
  reviewReason?: string;
};
