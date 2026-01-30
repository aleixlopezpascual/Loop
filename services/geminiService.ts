import { GoogleGenAI, Type } from "@google/genai";
import { AgeGroup, LearningStyle, LekoResponse } from "../types";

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
        },
        required: ["title", "description"],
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
        },
        required: ["question", "options", "correctAnswer"],
      },
    },
  },
  required: ["title", "summary", "outline", "flashcards", "studyPlan", "activities", "quiz"],
};

export const generateStudyMaterial = async (
  content: string,
  ageGroup: AgeGroup,
  learningStyle: LearningStyle,
  imageBase64?: string
): Promise<LekoResponse> => {
  let systemInstruction = `You are Leko, an AI Educational Assistant. `;

  // Custom logic for granular age groups
  switch (ageGroup) {
    case AgeGroup.CHILD: // 5-10
      systemInstruction += `The learner is a CHILD (ages 5-10). 
      CRITICAL RULES:
      1. OUTLINE: VERY short sentences. Max 5 words per point. Explain like a storybook.
      2. VISUALS: Provide specific 'visualKeyword' for every point (e.g., 'Dinosaur', 'Candy').
      3. TONE: Super fun, playful, use emojis.
      4. EXTRAS: Include "Stickers" ideas in activities.
      5. QUIZ: Include a simple, fun 5-question quiz.`;
      break;

    case AgeGroup.PRETEEN: // 11-14
      systemInstruction += `The learner is a PRETEEN (ages 11-14). 
      CRITICAL RULES:
      1. FOCUS: Flashcards and clear Summaries.
      2. TONE: Encouraging but not babyish. 
      3. OUTLINE: Simple hierarchy, "Mini mind map" style structure.
      4. QUIZ: Include a 5-question quiz to check understanding.`;
      break;

    case AgeGroup.TEEN: // 15-18
      systemInstruction += `The learner is a TEENAGER (ages 15-18). 
      CRITICAL RULES:
      1. FOCUS: Exam preparation and Subject Notebook style.
      2. QUIZ: You MUST generate a challenging 5-question quiz in the 'quiz' field.
      3. TONE: Relatable, include memory tips and mnemonics.
      4. OUTLINE: structured for presentation slides.`;
      break;

    case AgeGroup.YOUNG_ADULT: // 18-25
      systemInstruction += `The learner is a YOUNG ADULT (ages 18-25). 
      CRITICAL RULES:
      1. FOCUS: University/Professional level. Project management style study plans.
      2. TONE: Professional, concise, productivity-oriented.
      3. OUTLINE: Detailed, suitable for exporting to PDF.
      4. QUIZ: Include a 5-question professional knowledge check.`;
      break;

    case AgeGroup.ADULT: // 26+
      systemInstruction += `The learner is an ADULT (ages 26+). 
      CRITICAL RULES:
      1. FOCUS: Professional development and deep understanding.
      2. TONE: Sophisticated and direct.
      3. QUIZ: Include a 5-question assessment of key concepts.`;
      break;
  }

  systemInstruction += ` The learning style is ${learningStyle}. `;

  const prompt = `Transform the following content (which may include text, URL, or images) into a structured study guide: \n\n${content}`;

  try {
    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
      { text: prompt },
    ];

    if (imageBase64) {
      parts.unshift({
        inlineData: {
          mimeType: "image/jpeg",
          data: imageBase64,
        },
      });
    }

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

    const text = response.text;
    if (!text) throw new Error("No response generated");

    return JSON.parse(text) as LekoResponse;
  } catch (error) {
    console.error("Gemini Generation Error:", error);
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
