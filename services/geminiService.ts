import { GoogleGenAI, Type } from "@google/genai";
import { LearningStyle, LekoResponse } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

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

type GenerationOptions = {
  concept?: string;
  evaluationCriteria?: string;
  evaluationAttachmentName?: string;
  attachments?: Array<{ mimeType: string; data: string }>;
  imageMimeType?: string;
};

const buildSystemInstruction = (
  grade: string | undefined,
  learningStyle: LearningStyle,
  evaluationCriteria?: string
) => {
  let systemInstruction = `You are Leko, an AI Educational Assistant.`;

  if (grade) {
    systemInstruction += ` The class grade is ${grade}. Adapt vocabulary, depth, and examples to match this grade level.`;
  } else {
    systemInstruction += ` Adapt vocabulary and depth to a general middle-school audience if no grade is provided.`;
  }

  systemInstruction += ` The learning style is ${learningStyle}.`;
  systemInstruction += ` For every quiz question, include a concise 'conceptTag' representing the key concept being tested. `;
  systemInstruction += ` For every activity, include an 'expectedOutput' that states exactly what the student must submit so it can be evaluated. `;
  systemInstruction += ` Activities must require a text response only (no drawings, uploads, or physical materials). `;
  systemInstruction += ` Always generate at least 2 activities and at least 5 quiz questions. `;

  if (evaluationCriteria?.trim()) {
    systemInstruction += ` Keep the evaluation criteria in mind: ${evaluationCriteria.trim()}.`;
  }

  return systemInstruction;
};

const parseLekoResponse = (text: string | null | undefined, errorMessage: string): LekoResponse => {
  if (!text) throw new Error(errorMessage);
  return JSON.parse(text) as LekoResponse;
};

export const generateStudyMaterial = async (
  content: string,
  grade: string | undefined,
  learningStyle: LearningStyle,
  imageBase64?: string,
  options?: GenerationOptions
): Promise<LekoResponse> => {
  const systemInstruction = buildSystemInstruction(
    grade,
    learningStyle,
    options?.evaluationCriteria
  );

  const promptSections = [
    `Transform the following content (which may include text, URL, or images) into a structured study guide: \n\n${content}`,
  ];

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

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
      ...attachmentParts,
      { text: prompt },
    ];

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: {
        role: "user",
        parts: parts,
      },
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
        temperature: 0.7,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    return parseLekoResponse(response.text, "No response generated");
  } catch (error) {
    console.error("Gemini Generation Error:", error);
    throw error;
  }
};

export const reviseStudyMaterial = async (
  currentResult: LekoResponse,
  revisionRequest: string,
  grade: string | undefined,
  learningStyle: LearningStyle,
  evaluationCriteria?: string
): Promise<LekoResponse> => {
  const systemInstruction = buildSystemInstruction(grade, learningStyle, evaluationCriteria);
  const prompt = `You are revising an existing study guide JSON. Apply the requested changes while preserving the exact JSON structure and keys. Only update content that is necessary to satisfy the request.\n\nRequested changes:\n${revisionRequest}\n\nCurrent JSON:\n${JSON.stringify(
    currentResult
  )}`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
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

    return parseLekoResponse(response.text, "No response generated");
  } catch (error) {
    console.error("Gemini Revision Error:", error);
    throw error;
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
  let systemInstruction = `You are Leko, an AI Educational Assistant. Evaluate student activity responses.`;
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
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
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
    throw error;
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
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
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
    throw error;
  }
};

export const translateStudyMaterial = async (
  currentResult: LekoResponse,
  targetLanguage: string
): Promise<LekoResponse> => {
  const prompt = `Translate the following study guide JSON into ${targetLanguage}. Maintain the exact same JSON structure and keys. Only translate the values (text content).`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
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
    return JSON.parse(text) as LekoResponse;
  } catch (error) {
    console.error("Translation Error:", error);
    throw error;
  }
};
