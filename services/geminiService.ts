import { GoogleGenAI, Type } from "@google/genai";
import {
  ClassInsights,
  LearningStyle,
  LoopResponse,
  QuizQuestion,
  StudentInterventions,
} from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Text/multimodal model list for Gemini. The first model is used for every request;
 * if it returns a rate-limit error (429, RESOURCE_EXHAUSTED, or message containing
 * "rate limit" / "quota"), the next model in the list is tried automatically.
 * Order: primary (env or default) → gemini-2.5-flash → gemini-2.5-flash-lite → gemma-3-27b-it.
 * Override the primary only via GEMINI_TEXT_MODEL; fallbacks are fixed in code.
 */
const TEXT_MODEL_PRIMARY = process.env.GEMINI_TEXT_MODEL || "gemini-3-flash-preview";
const TEXT_MODELS: string[] = [
  TEXT_MODEL_PRIMARY,
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemma-3-27b-it",
];

/** Small thinking budget (tokens) for mission generation and student interventions. */
const THINKING_BUDGET_SMALL = 1024;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: "A catchy title for the study material" },
    summary: { type: Type.STRING, description: "A brief, age-appropriate summary of the topic" },
    outline: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          point: { type: Type.STRING, description: "Main concept" },
          subpoints: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Details explaining the concept",
          },
          visualKeyword: {
            type: Type.STRING,
            description:
              "A single english keyword to search for an image representing this concept (e.g. 'Volcano', 'DNA', 'Rome')",
          },
        },
        required: ["point", "subpoints", "visualKeyword"],
      },
    },
    flashcards: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          front: { type: Type.STRING, description: "Question or term" },
          back: { type: Type.STRING, description: "Answer or definition" },
        },
        required: ["front", "back"],
      },
    },
    studyPlan: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          day: { type: Type.STRING, description: "Timeframe (e.g., Day 1, Week 1)" },
          tasks: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Specific study actions",
          },
        },
        required: ["day", "tasks"],
      },
    },
    activities: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: "Name of activity" },
          description: { type: Type.STRING, description: "Instructions for the activity" },
          expectedOutput: {
            type: Type.STRING,
            description:
              "Specific student deliverable for evaluation (e.g., 'Submit a 5-sentence summary with 3 key terms highlighted')",
          },
        },
        required: ["title", "description", "expectedOutput"],
      },
    },
    quiz: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING, description: "A multiple choice question" },
          options: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "4 possible answers",
          },
          correctAnswer: {
            type: Type.INTEGER,
            description: "The index (0-3) of the correct answer",
          },
          conceptTag: {
            type: Type.STRING,
            description: "A short concept label for analytics (e.g., 'Orbit', 'Photosynthesis')",
          },
          explanation: {
            type: Type.STRING,
            description:
              "One short sentence explaining why the correct answer is correct, so students can learn from results.",
          },
        },
        required: ["question", "options", "correctAnswer", "conceptTag"],
      },
    },
  },
  required: ["title", "summary", "outline", "flashcards", "studyPlan", "activities", "quiz"],
};

const ACTIVITY_GRADE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    score: {
      type: Type.INTEGER,
      description: "Score from 0 to 100 based on the evaluation criteria.",
    },
    feedback: {
      type: Type.STRING,
      description: "Short, actionable feedback for the student.",
    },
  },
  required: ["score", "feedback"],
};

const QUIZ_EXPLANATIONS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    explanations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        "One brief explanation per quiz question: why the correct answer is correct and what to remember.",
    },
  },
  required: ["explanations"],
};

const CLASS_INSIGHTS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    keyMisconceptions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "2-4 concise misconceptions or weak areas.",
    },
    recommendedReteachConcept: {
      type: Type.STRING,
      description: "Single concept to reteach next.",
    },
    suggestedFollowUpActivity: {
      type: Type.STRING,
      description: "One short activity suggestion aligned to the reteach concept.",
    },
    studentsAtRisk: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: "Student name or identifier." },
          reason: { type: Type.STRING, description: "Why the student is at risk." },
        },
        required: ["name", "reason"],
      },
    },
  },
  required: [
    "keyMisconceptions",
    "recommendedReteachConcept",
    "suggestedFollowUpActivity",
    "studentsAtRisk",
  ],
};

const STUDENT_INTERVENTIONS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    trendSummary: {
      type: Type.STRING,
      description: "Brief summary of the student's performance trend over time.",
    },
    interventions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "3-5 concrete, actionable intervention suggestions.",
    },
  },
  required: ["trendSummary", "interventions"],
};

type GenerationOptions = {
  concept?: string;
  evaluationCriteria?: string;
  evaluationAttachmentName?: string;
  attachments?: Array<{ mimeType: string; data: string }>;
  imageMimeType?: string;
  videoBase64?: string;
  videoMimeType?: string;
  useThinking?: boolean;
};

const buildSystemInstruction = (
  grade: string | undefined,
  learningStyle: LearningStyle,
  evaluationCriteria?: string
) => {
  let systemInstruction = `You are Loop, an AI Educational Assistant.`;

  if (grade) {
    systemInstruction += ` The class grade is ${grade}. Adapt vocabulary, depth, and examples to match this grade level.`;
  } else {
    systemInstruction += ` Adapt vocabulary and depth to a general middle-school audience if no grade is provided.`;
  }

  systemInstruction += ` The learning style is ${learningStyle}.`;
  systemInstruction += ` For every quiz question, include a concise 'conceptTag' representing the key concept being tested, and an 'explanation' (one short sentence) explaining why the correct answer is correct so students can learn from their results. `;
  systemInstruction += ` For every activity, include an 'expectedOutput' that states exactly what the student must submit so it can be evaluated. `;
  systemInstruction += ` Activities must require a text response only (no drawings, uploads, or physical materials). `;
  systemInstruction += ` Always generate at least 2 activities and at least 5 quiz questions. `;

  if (evaluationCriteria?.trim()) {
    systemInstruction += ` Keep the evaluation criteria in mind: ${evaluationCriteria.trim()}.`;
  }

  return systemInstruction;
};

const parseLoopResponse = (text: string | null | undefined, errorMessage: string): LoopResponse => {
  if (!text) throw new Error(errorMessage);
  return JSON.parse(text) as LoopResponse;
};

/** User-facing message when the AI is rate limited. */
const RATE_LIMIT_MESSAGE =
  "The AI is temporarily rate limited. Please wait a few minutes and try again.";

function isRateLimitError(error: unknown): boolean {
  if (error == null) return false;
  const status = (error as { status?: number }).status;
  if (status === 429) return true;
  const code = (error as { code?: number }).code;
  if (code === 429) return true;
  const nestedStatus = (error as { error?: { status?: string } }).error?.status;
  if (nestedStatus === "RESOURCE_EXHAUSTED") return true;
  const msg = error instanceof Error ? error.message : String(error);
  const lower = msg.toLowerCase();
  return (
    lower.includes("rate limit") ||
    lower.includes("resource exhausted") ||
    lower.includes("quota") ||
    lower.includes("resource_exhausted")
  );
}

type GenerateContentOptions = Parameters<typeof ai.models.generateContent>[0];

/**
 * Calls the Gemini API with TEXT_MODELS in order. On success, returns the response.
 * On rate-limit error (see isRateLimitError), tries the next model; other errors
 * are thrown immediately. If all models are exhausted, throws the normalized rate-limit message.
 */
async function generateContentWithFallback(
  options: Omit<GenerateContentOptions, "model">
): Promise<{ text: string | undefined }> {
  let lastError: unknown;
  for (const model of TEXT_MODELS) {
    try {
      return await ai.models.generateContent({ model, ...options });
    } catch (e) {
      lastError = e;
      if (!isRateLimitError(e)) throw normalizeGeminiError(e);
    }
  }
  throw normalizeGeminiError(lastError);
}

/**
 * Normalizes Gemini/API errors: rate-limit conditions become a clear user-facing message;
 * other errors are rethrown unchanged.
 */
function normalizeGeminiError(error: unknown): never {
  if (isRateLimitError(error)) {
    throw new Error(RATE_LIMIT_MESSAGE);
  }
  if (error instanceof Error) throw error;
  throw new Error(String(error));
}

export const generateStudyMaterial = async (
  content: string,
  grade: string | undefined,
  learningStyle: LearningStyle,
  imageBase64?: string,
  options?: GenerationOptions
): Promise<LoopResponse> => {
  const systemInstruction = buildSystemInstruction(
    grade,
    learningStyle,
    options?.evaluationCriteria
  );

  const isVideoOnly =
    !content.trim() && options?.videoBase64 && !options?.attachments?.length && !imageBase64;
  const mainPromptLine = isVideoOnly
    ? "Analyze the attached video and extract key educational concepts. Use them to build a structured study guide."
    : `Transform the following content (which may include text, URL, images, or video) into a structured study guide: \n\n${content}`;
  const promptSections = [mainPromptLine];

  if (options?.concept?.trim()) {
    promptSections.push(
      `Key concept to emphasize: ${options.concept.trim()}. Use your background knowledge as if you had researched this concept.`
    );
  }

  if (options?.evaluationCriteria?.trim()) {
    promptSections.push(
      `Evaluation criteria: ${options.evaluationCriteria.trim()}. Shape the study materials so performance can be evaluated against this criteria.`
    );
  }

  if (options?.evaluationAttachmentName?.trim()) {
    promptSections.push(
      `An evaluation criteria document is attached (${options.evaluationAttachmentName.trim()}). Use it to understand how to evaluate the mission.`
    );
  }

  const prompt = promptSections.join("\n\n");

  try {
    const attachmentParts =
      options?.attachments?.map((attachment) => ({
        inlineData: {
          mimeType: attachment.mimeType,
          data: attachment.data,
        },
      })) ?? [];

    if (imageBase64) {
      attachmentParts.unshift({
        inlineData: {
          mimeType: options?.imageMimeType ?? "image/jpeg",
          data: imageBase64,
        },
      });
    }
    if (options?.videoBase64) {
      attachmentParts.push({
        inlineData: {
          mimeType: options.videoMimeType ?? "video/mp4",
          data: options.videoBase64,
        },
      });
    }

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
      ...attachmentParts,
      { text: prompt },
    ];

    const response = await generateContentWithFallback({
      contents: {
        role: "user",
        parts: parts,
      },
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
        temperature: 0.7,
        thinkingConfig: {
          thinkingBudget: options?.useThinking ? THINKING_BUDGET_SMALL : 0,
        },
      },
    });

    return parseLoopResponse(response.text, "No response generated");
  } catch (error) {
    console.error("Gemini Generation Error:", error);
    throw normalizeGeminiError(error);
  }
};

export const reviseStudyMaterial = async (
  currentResult: LoopResponse,
  revisionRequest: string,
  grade: string | undefined,
  learningStyle: LearningStyle,
  evaluationCriteria?: string
): Promise<LoopResponse> => {
  const systemInstruction = buildSystemInstruction(grade, learningStyle, evaluationCriteria);
  const prompt = `You are revising an existing study guide JSON. Apply the requested changes while preserving the exact JSON structure and keys. Only update content that is necessary to satisfy the request.\n\nRequested changes:\n${revisionRequest}\n\nCurrent JSON:\n${JSON.stringify(
    currentResult
  )}`;

  try {
    const response = await generateContentWithFallback({
      contents: {
        role: "user",
        parts: [{ text: prompt }],
      },
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
        temperature: 0.6,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    return parseLoopResponse(response.text, "No response generated");
  } catch (error) {
    console.error("Gemini Revision Error:", error);
    throw normalizeGeminiError(error);
  }
};

export const gradeActivityResponse = async (params: {
  activityTitle: string;
  activityDescription: string;
  expectedOutput?: string;
  studentResponse: string;
  evaluationCriteria?: string;
  evaluationAttachments?: Array<{ mimeType: string; data: string; name?: string }>;
  grade?: string;
}): Promise<{ score: number; feedback: string }> => {
  let systemInstruction = `You are Loop, an AI Educational Assistant. Evaluate student activity responses.`;
  if (params.grade) {
    systemInstruction += ` The class grade is ${params.grade}. Use grade-appropriate expectations.`;
  }
  if (params.evaluationCriteria?.trim()) {
    systemInstruction += ` Use the evaluation criteria: ${params.evaluationCriteria.trim()}.`;
  }
  systemInstruction += ` Return a score from 0 to 100 and brief feedback.`;

  const promptSections = [
    `Activity title: ${params.activityTitle}
Activity instructions: ${params.activityDescription}
Expected output: ${params.expectedOutput || "Not provided"}
Student response: ${params.studentResponse}`,
  ];
  if (params.evaluationAttachments?.length) {
    const attachmentNames = params.evaluationAttachments
      .map((attachment) => attachment.name)
      .filter(Boolean)
      .join(", ");
    promptSections.push(
      `Evaluation documents attached${attachmentNames ? ` (${attachmentNames})` : ""}. Use them for grading.`
    );
  }
  const prompt = promptSections.join("\n\n");

  try {
    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
      ...(params.evaluationAttachments?.map((attachment) => ({
        inlineData: {
          mimeType: attachment.mimeType,
          data: attachment.data,
        },
      })) ?? []),
      { text: prompt },
    ];
    const response = await generateContentWithFallback({
      contents: {
        role: "user",
        parts: parts,
      },
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: ACTIVITY_GRADE_SCHEMA,
        temperature: 0.3,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    const parsed = JSON.parse(response.text || "{}") as { score: number; feedback: string };
    if (typeof parsed.score !== "number" || typeof parsed.feedback !== "string") {
      throw new Error("Invalid grading response");
    }
    return parsed;
  } catch (error) {
    console.error("Gemini Activity Grading Error:", error);
    throw normalizeGeminiError(error);
  }
};

/**
 * Uses Gemini to generate brief explanations for each quiz question after the student completes the quiz.
 * One explanation per question: why the correct answer is correct (and optionally reference the student's choice if wrong).
 */
export const explainQuizResults = async (
  questions: QuizQuestion[],
  userAnswers: (number | null)[]
): Promise<string[]> => {
  if (questions.length === 0) return [];

  const systemInstruction = `You are Loop, an AI Educational Assistant. For each quiz question, write one brief explanation (1-2 sentences) that helps the student learn: explain why the correct answer is correct. If the student chose a wrong answer, you may briefly mention why that choice was incorrect. Keep explanations clear and educational. Return exactly one explanation per question, in the same order as the questions.`;

  const promptParts = questions.map((q, i) => {
    const correctText = q.options[q.correctAnswer];
    const chosenIdx = userAnswers[i] ?? null;
    const chosenText = chosenIdx !== null ? q.options[chosenIdx] : null;
    const wasCorrect = chosenIdx === q.correctAnswer;
    return `Question ${i + 1}: ${q.question}
Options: ${q.options.join(" | ")}
Correct answer: ${correctText}${chosenText != null && !wasCorrect ? `\nStudent chose: ${chosenText} (incorrect)` : ""}`;
  });

  const prompt = `Explain each answer briefly for the student.\n\n${promptParts.join("\n\n")}`;

  try {
    const response = await generateContentWithFallback({
      contents: {
        role: "user",
        parts: [{ text: prompt }],
      },
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: QUIZ_EXPLANATIONS_SCHEMA,
        temperature: 0.4,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    const parsed = JSON.parse(response.text || "{}") as { explanations?: string[] };
    const explanations = parsed.explanations ?? [];
    if (!Array.isArray(explanations) || explanations.length < questions.length) {
      return questions.map((_, i) => explanations[i] ?? "Review the material for this topic.");
    }
    return explanations.slice(0, questions.length);
  } catch (error) {
    console.error("Gemini Quiz Explanations Error:", error);
    throw normalizeGeminiError(error);
  }
};

export const generateClassInsights = async (params: {
  summary: Record<string, unknown>;
  grade?: string;
}): Promise<ClassInsights> => {
  let systemInstruction =
    "You are Loop, an AI Educational Assistant helping teachers interpret class analytics.";
  if (params.grade) {
    systemInstruction += ` The class grade is ${params.grade}. Use grade-appropriate language.`;
  }
  systemInstruction +=
    " Provide concise, actionable insights based on the analytics summary. Avoid sensitive or judgmental language.";

  const prompt = `Generate AI insights from this class analytics summary JSON:\n\n${JSON.stringify(
    params.summary
  )}\n\nRules:\n- Key misconceptions: 2-4 short bullet-like phrases.\n- Reteach concept: single concept name.\n- Follow-up activity: one sentence.\n- Students at risk: up to 5 students with specific, data-based reasons.\n- Use studentSignals.name values exactly as provided (these are emails). Do not use generic labels like "Student".`;

  try {
    const response = await generateContentWithFallback({
      contents: {
        role: "user",
        parts: [{ text: prompt }],
      },
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: CLASS_INSIGHTS_SCHEMA,
        temperature: 0.4,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });
    const text = response.text;
    if (!text) throw new Error("Class insights generation failed");
    return JSON.parse(text) as ClassInsights;
  } catch (error) {
    console.error("Gemini Class Insights Error:", error);
    throw normalizeGeminiError(error);
  }
};

export const generateStudentInterventions = async (params: {
  summary: Record<string, unknown>;
  grade?: string;
}): Promise<StudentInterventions> => {
  let systemInstruction =
    "You are Loop, an AI Educational Assistant helping teachers support individual students.";
  if (params.grade) {
    systemInstruction += ` The student's class grade is ${params.grade}. Use grade-appropriate language.`;
  }
  systemInstruction +=
    " Based on the student's classes, missions, quiz and activity results, provide a brief trend summary and 3-5 personalized intervention suggestions (concrete, actionable). Avoid judgmental language.";

  const prompt = `Generate a trend summary and intervention suggestions from this student report summary JSON:\n\n${JSON.stringify(
    params.summary
  )}\n\nRules:\n- trendSummary: one or two sentences on performance over time.\n- interventions: 3-5 specific, actionable suggestions (e.g., reteach concept X, practice activity Y).`;

  try {
    const response = await generateContentWithFallback({
      contents: {
        role: "user",
        parts: [{ text: prompt }],
      },
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: STUDENT_INTERVENTIONS_SCHEMA,
        temperature: 0.4,
        thinkingConfig: { thinkingBudget: THINKING_BUDGET_SMALL },
      },
    });
    const text = response.text;
    if (!text) throw new Error("Student interventions generation failed");
    return JSON.parse(text) as StudentInterventions;
  } catch (error) {
    console.error("Gemini Student Interventions Error:", error);
    throw normalizeGeminiError(error);
  }
};

export const summarizeLiveSession = async (params: {
  transcript: string;
  missionTitle?: string;
  missionSummary?: string;
}): Promise<string> => {
  const missionContext = params.missionTitle
    ? `Mission: ${params.missionTitle}\nMission summary: ${params.missionSummary || "Not provided"}`
    : "No mission context provided.";
  const prompt = `Summarize the following live class transcript in 3-5 concise bullet points. Focus on learning highlights and next steps.\n\n${missionContext}\n\nTranscript:\n${params.transcript}`;

  try {
    const response = await generateContentWithFallback({
      contents: {
        role: "user",
        parts: [{ text: prompt }],
      },
      config: {
        responseMimeType: "text/plain",
        temperature: 0.3,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });
    const text = response.text;
    if (!text) throw new Error("Summary generation failed");
    return text.trim();
  } catch (error) {
    console.error("Gemini Summary Error:", error);
    throw normalizeGeminiError(error);
  }
};

export const translateStudyMaterial = async (
  currentResult: LoopResponse,
  targetLanguage: string
): Promise<LoopResponse> => {
  const prompt = `Translate the following study guide JSON into ${targetLanguage}. Maintain the exact same JSON structure and keys. Only translate the values (text content).`;

  try {
    const response = await generateContentWithFallback({
      contents: {
        role: "user",
        parts: [{ text: prompt + "\n\n" + JSON.stringify(currentResult) }],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    const text = response.text;
    if (!text) throw new Error("Translation failed");
    return JSON.parse(text) as LoopResponse;
  } catch (error) {
    console.error("Translation Error:", error);
    throw normalizeGeminiError(error);
  }
};

/** Ask Loop text mode: chat Q&A with mission context using Gemini 3 Flash. */
export const askLoopText = async (params: {
  messages: Array<{ role: "user" | "model"; text: string }>;
  missionTitle?: string;
  missionSummary?: string;
}): Promise<string> => {
  const missionContext =
    params.missionTitle && params.missionSummary
      ? `This conversation is about the mission: ${params.missionTitle}. Mission summary: ${params.missionSummary}.`
      : params.missionTitle
        ? `This conversation is about the mission: ${params.missionTitle}.`
        : "Answer as a helpful tutor.";
  const systemInstruction = `You are Loop, an AI educational assistant. ${missionContext} Answer concisely and help the student learn.`;

  const conversation =
    params.messages.length > 0
      ? params.messages
          .map((m) => (m.role === "user" ? `User: ${m.text}` : `Loop: ${m.text}`))
          .join("\n\n") + "\n\nLoop:"
      : "";
  const prompt = conversation || "Loop:";

  try {
    const response = await generateContentWithFallback({
      contents: {
        role: "user",
        parts: [{ text: prompt }],
      },
      config: {
        systemInstruction,
        responseMimeType: "text/plain",
        temperature: 0.7,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });
    const text = response.text;
    if (!text) throw new Error("Ask Loop text response empty");
    return text.trim();
  } catch (error) {
    console.error("Ask Loop Text Error:", error);
    throw normalizeGeminiError(error);
  }
};

/** Suggest a mission title from lesson context (Gemini 3 Flash, plain text). */
export const suggestMissionTitle = async (context: {
  summary?: string;
  title?: string;
  topic?: string;
}): Promise<string> => {
  const parts: string[] = [];
  if (context.title) parts.push(`Current material title: ${context.title}`);
  if (context.summary) parts.push(`Summary: ${context.summary}`);
  if (context.topic) parts.push(`Topic: ${context.topic}`);
  const contextBlock = parts.length ? parts.join("\n") : "General study mission.";
  const prompt = `Based on this lesson context, suggest a single concise mission title (one line) suitable for students. Output only the title, no quotes or preamble.\n\n${contextBlock}`;

  try {
    const response = await generateContentWithFallback({
      contents: {
        role: "user",
        parts: [{ text: prompt }],
      },
      config: {
        temperature: 0.6,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });
    const text = response.text?.trim() ?? "";
    return text;
  } catch (error) {
    console.error("Gemini Suggest Mission Title Error:", error);
    throw normalizeGeminiError(error);
  }
};

/** Suggest evaluation criteria from lesson context (Gemini 3 Flash, plain text). */
export const suggestEvaluationCriteria = async (context: {
  summary?: string;
  activities?: { title: string; expectedOutput?: string }[];
  topic?: string;
}): Promise<string> => {
  const parts: string[] = [];
  if (context.summary) parts.push(`Summary: ${context.summary}`);
  if (context.topic) parts.push(`Topic: ${context.topic}`);
  if (context.activities?.length) {
    parts.push(
      "Activities and expected outputs:\n" +
        context.activities
          .map((a) => `- ${a.title}${a.expectedOutput ? `: ${a.expectedOutput}` : ""}`)
          .join("\n")
    );
  }
  const contextBlock = parts.length ? parts.join("\n") : "General study mission.";
  const prompt = `Based on this lesson context, suggest short evaluation criteria (skills, rubric, expectations) in a few sentences for teachers to evaluate student performance. Output only the criteria text, no preamble.\n\n${contextBlock}`;

  try {
    const response = await generateContentWithFallback({
      contents: {
        role: "user",
        parts: [{ text: prompt }],
      },
      config: {
        temperature: 0.6,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });
    const text = response.text?.trim() ?? "";
    return text;
  } catch (error) {
    console.error("Gemini Suggest Evaluation Criteria Error:", error);
    throw normalizeGeminiError(error);
  }
};
