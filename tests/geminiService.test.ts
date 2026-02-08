import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const { mockGenerateContent } = vi.hoisted(() => ({
  mockGenerateContent: vi.fn(),
}));

vi.mock("@google/genai", () => ({
  GoogleGenAI: vi.fn(function () {
    return { models: { generateContent: mockGenerateContent } };
  }),
  Type: {},
}));

import {
  explainQuizResults,
  generateStudyMaterial,
  reviseStudyMaterial,
  suggestEvaluationCriteria,
  suggestMissionTitle,
  translateStudyMaterial,
} from "../services/geminiService";
import { LearningStyle, type LoopResponse } from "../types";

/** Must match the user-facing message in geminiService when rate limit is detected. */
const RATE_LIMIT_MESSAGE =
  "The AI is temporarily rate limited. Please wait a few minutes and try again.";

const validLoopJson = {
  title: "Test Title",
  summary: "A brief summary.",
  outline: [{ point: "Main point", subpoints: ["Sub 1"], visualKeyword: "Keyword" }],
  flashcards: [{ front: "Question", back: "Answer" }],
  studyPlan: [{ day: "Day 1", tasks: ["Read chapter"] }],
  activities: [
    {
      title: "Activity 1",
      description: "Do this.",
      expectedOutput: "Submit a short written response summarizing the concept.",
    },
  ],
  quiz: [
    {
      question: "What is it?",
      options: ["A", "B", "C", "D"],
      correctAnswer: 0,
      conceptTag: "Test Concept",
      explanation: "A is correct because it matches the definition.",
    },
  ],
};

describe("geminiService", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    mockGenerateContent.mockReset();
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  describe("generateStudyMaterial", () => {
    it("returns parsed LoopResponse when API returns valid JSON", async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: JSON.stringify(validLoopJson),
      });

      const result = await generateStudyMaterial("Some content", "Grade 8", LearningStyle.VISUAL);

      expect(result).toEqual(validLoopJson);
      expect(result.title).toBe("Test Title");
      expect(result.summary).toBe("A brief summary.");
      expect(result.outline).toHaveLength(1);
      expect(result.flashcards).toHaveLength(1);
      expect(result.studyPlan).toHaveLength(1);
      expect(result.activities).toHaveLength(1);
      expect(result.quiz).toHaveLength(1);
    });

    it("calls API with correct model, responseMimeType, and content", async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: JSON.stringify(validLoopJson),
      });

      await generateStudyMaterial("User notes here", "Grade 10", LearningStyle.STRUCTURED);

      expect(mockGenerateContent).toHaveBeenCalledTimes(1);
      const call = mockGenerateContent.mock.calls[0][0];
      expect(call.model).toBe("gemini-3-flash-preview");
      expect(call.config.responseMimeType).toBe("application/json");
      expect(call.config.systemInstruction).toContain("Grade 10");
      expect(call.config.systemInstruction.toLowerCase()).toContain("structured");
      expect(call.contents.parts).toEqual([
        {
          text: "Transform the following content (which may include text, URL, images, or video) into a structured study guide: \n\nUser notes here",
        },
      ]);
    });

    it("retries with fallback model when first model returns rate limit", async () => {
      mockGenerateContent
        .mockRejectedValueOnce(new Error("Resource exhausted"))
        .mockResolvedValueOnce({ text: JSON.stringify(validLoopJson) });

      const result = await generateStudyMaterial("Content", "Grade 8", LearningStyle.VISUAL);

      expect(mockGenerateContent).toHaveBeenCalledTimes(2);
      expect(mockGenerateContent.mock.calls[0][0].model).toBe("gemini-3-flash-preview");
      expect(mockGenerateContent.mock.calls[1][0].model).toBe("gemini-2.5-flash");
      expect(result.title).toBe("Test Title");
    });

    it("includes video part when options.videoBase64 and videoMimeType are provided", async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: JSON.stringify(validLoopJson),
      });

      await generateStudyMaterial(
        "Notes about the video",
        "Grade 6",
        LearningStyle.VISUAL,
        undefined,
        { videoBase64: "videoBase64Data", videoMimeType: "video/mp4" }
      );

      const call = mockGenerateContent.mock.calls[0][0];
      expect(call.contents.parts).toHaveLength(2);
      expect(call.contents.parts[0]).toEqual({
        inlineData: { mimeType: "video/mp4", data: "videoBase64Data" },
      });
      expect(call.contents.parts[1].text).toContain("Notes about the video");
    });

    it("uses video-only prompt when content is empty and only video is provided", async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: JSON.stringify(validLoopJson),
      });

      await generateStudyMaterial("", "Grade 5", LearningStyle.PLAYFUL, undefined, {
        videoBase64: "videoData",
        videoMimeType: "video/webm",
      });

      const call = mockGenerateContent.mock.calls[0][0];
      expect(call.contents.parts).toHaveLength(2);
      expect(call.contents.parts[0]).toEqual({
        inlineData: { mimeType: "video/webm", data: "videoData" },
      });
      expect(call.contents.parts[1].text).toContain("Analyze the attached video");
      expect(call.contents.parts[1].text).toContain("structured study guide");
    });

    it("includes image part when imageBase64 is provided", async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: JSON.stringify(validLoopJson),
      });

      await generateStudyMaterial(
        "Describe this image",
        "Grade 4",
        LearningStyle.PLAYFUL,
        "base64data"
      );

      const call = mockGenerateContent.mock.calls[0][0];
      expect(call.contents.parts).toHaveLength(2);
      expect(call.contents.parts[0]).toEqual({
        inlineData: { mimeType: "image/jpeg", data: "base64data" },
      });
      expect(call.contents.parts[1].text).toContain("Describe this image");
    });

    it("throws when API returns empty text", async () => {
      mockGenerateContent.mockResolvedValueOnce({ text: undefined });

      await expect(
        generateStudyMaterial("content", "Grade 12", LearningStyle.VISUAL)
      ).rejects.toThrow("No response generated");
    });

    it("throws when API returns null text", async () => {
      mockGenerateContent.mockResolvedValueOnce({ text: null });

      await expect(
        generateStudyMaterial("content", "Grade 12", LearningStyle.VISUAL)
      ).rejects.toThrow("No response generated");
    });

    it("rethrows when API throws", async () => {
      const err = new Error("Network error");
      mockGenerateContent.mockRejectedValueOnce(err);

      await expect(
        generateStudyMaterial("content", "College", LearningStyle.VISUAL)
      ).rejects.toThrow("Network error");
    });

    it("uses thinking budget when useThinking: true is passed in options", async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: JSON.stringify(validLoopJson),
      });

      await generateStudyMaterial("content", "Grade 8", LearningStyle.VISUAL, undefined, {
        useThinking: true,
      });

      expect(mockGenerateContent).toHaveBeenCalledTimes(1);
      const call = mockGenerateContent.mock.calls[0][0];
      expect(call.config.thinkingConfig).toEqual({ thinkingBudget: 1024 });
    });
  });

  describe("translateStudyMaterial", () => {
    const currentResult: LoopResponse = {
      ...validLoopJson,
      id: "1",
      timestamp: 123,
    };

    it("returns parsed LoopResponse when API returns valid translated JSON", async () => {
      const translated = { ...validLoopJson, title: "Título de prueba" };
      mockGenerateContent.mockResolvedValueOnce({
        text: JSON.stringify(translated),
      });

      const result = await translateStudyMaterial(currentResult, "Spanish");

      expect(result.title).toBe("Título de prueba");
      expect(result.summary).toBe("A brief summary.");
    });

    it("calls API with prompt containing currentResult and target language", async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: JSON.stringify(validLoopJson),
      });

      await translateStudyMaterial(currentResult, "French");

      const call = mockGenerateContent.mock.calls[0][0];
      expect(call.contents.parts[0].text).toContain("French");
      expect(call.contents.parts[0].text).toContain("Test Title");
    });

    it("throws when API returns empty text", async () => {
      mockGenerateContent.mockResolvedValueOnce({ text: "" });

      await expect(translateStudyMaterial(currentResult, "German")).rejects.toThrow(
        "Translation failed"
      );
    });

    it("rethrows when API throws", async () => {
      mockGenerateContent.mockRejectedValue(new Error("Rate limit"));

      await expect(translateStudyMaterial(currentResult, "Italian")).rejects.toThrow(
        RATE_LIMIT_MESSAGE
      );
    });
  });

  describe("reviseStudyMaterial", () => {
    const currentResult: LoopResponse = {
      ...validLoopJson,
      id: "revision-1",
      timestamp: 123,
    };

    it("returns parsed LoopResponse when API returns valid JSON", async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: JSON.stringify(validLoopJson),
      });

      const result = await reviseStudyMaterial(
        currentResult,
        "Add two more flashcards about key vocabulary.",
        "Grade 6",
        LearningStyle.VISUAL
      );

      expect(result).toEqual(validLoopJson);
    });

    it("includes revision request and current JSON in prompt", async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: JSON.stringify(validLoopJson),
      });

      await reviseStudyMaterial(
        currentResult,
        "Simplify the summary and add an extra quiz question.",
        "Grade 9",
        LearningStyle.STRUCTURED
      );

      const call = mockGenerateContent.mock.calls[0][0];
      expect(call.contents.parts[0].text).toContain("Simplify the summary");
      expect(call.contents.parts[0].text).toContain("Test Title");
    });
  });

  describe("explainQuizResults", () => {
    const questions = [
      {
        question: "What is the capital of France?",
        options: ["London", "Paris", "Berlin", "Madrid"],
        correctAnswer: 1,
        conceptTag: "Geography",
      },
      {
        question: "Which planet is closest to the Sun?",
        options: ["Venus", "Mercury", "Earth", "Mars"],
        correctAnswer: 1,
        conceptTag: "Science",
      },
    ];

    it("returns explanations array when API returns valid JSON", async () => {
      const userAnswers: (number | null)[] = [1, 0]; // Paris correct, second question wrong (chose Venus)
      mockGenerateContent.mockResolvedValueOnce({
        text: JSON.stringify({
          explanations: [
            "Paris is the capital of France and has been since the 10th century.",
            "Mercury is the closest planet to the Sun; Venus is the second.",
          ],
        }),
      });

      const result = await explainQuizResults(questions, userAnswers);

      expect(result).toHaveLength(2);
      expect(result[0]).toContain("Paris");
      expect(result[1]).toContain("Mercury");
      expect(mockGenerateContent).toHaveBeenCalledTimes(1);
      const call = mockGenerateContent.mock.calls[0][0];
      expect(call.model).toBe("gemini-3-flash-preview");
      expect(call.config.responseMimeType).toBe("application/json");
      expect(call.contents.parts[0].text).toContain("What is the capital of France?");
      expect(call.contents.parts[0].text).toContain("Student chose: Venus");
    });

    it("returns empty array when questions array is empty", async () => {
      const result = await explainQuizResults([], []);

      expect(result).toEqual([]);
      expect(mockGenerateContent).not.toHaveBeenCalled();
    });

    it("returns fallback for missing explanations when API returns fewer than questions", async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: JSON.stringify({
          explanations: ["Only one explanation returned."],
        }),
      });

      const result = await explainQuizResults(questions, [1, 1]);

      expect(result).toHaveLength(2);
      expect(result[0]).toBe("Only one explanation returned.");
      expect(result[1]).toBe("Review the material for this topic.");
    });

    it("throws when API throws", async () => {
      mockGenerateContent.mockRejectedValueOnce(new Error("Network error"));

      await expect(explainQuizResults(questions, [1, 1])).rejects.toThrow("Network error");
    });
  });

  describe("suggestMissionTitle", () => {
    it("returns trimmed text when API returns valid response", async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: "  Photosynthesis: From Sunlight to Sugar  ",
      });

      const result = await suggestMissionTitle({
        title: "Plants",
        summary: "How plants make food.",
      });

      expect(result).toBe("Photosynthesis: From Sunlight to Sugar");
      expect(mockGenerateContent).toHaveBeenCalledTimes(1);
    });

    it("calls API with correct model and no JSON schema", async () => {
      mockGenerateContent.mockResolvedValueOnce({ text: "Mission Title" });

      await suggestMissionTitle({ topic: "The water cycle" });

      const call = mockGenerateContent.mock.calls[0][0];
      expect(call.model).toBe("gemini-3-flash-preview");
      expect(call.config).not.toHaveProperty("responseSchema");
      expect(call.config).not.toHaveProperty("responseMimeType");
      expect(call.config.thinkingConfig).toEqual({ thinkingBudget: 0 });
      expect(call.config.temperature).toBe(0.6);
    });

    it("includes title, summary, and topic in prompt when provided", async () => {
      mockGenerateContent.mockResolvedValueOnce({ text: "Suggested Title" });

      await suggestMissionTitle({
        title: "Material Title",
        summary: "A short summary.",
        topic: "Biology basics",
      });

      const prompt = mockGenerateContent.mock.calls[0][0].contents.parts[0].text;
      expect(prompt).toContain("Current material title: Material Title");
      expect(prompt).toContain("Summary: A short summary.");
      expect(prompt).toContain("Topic: Biology basics");
      expect(prompt).toContain("suggest a single concise mission title");
    });

    it("returns empty string when API returns empty or whitespace", async () => {
      mockGenerateContent.mockResolvedValueOnce({ text: "   \n  " });

      const result = await suggestMissionTitle({ topic: "Math" });

      expect(result).toBe("");
    });

    it("throws when API throws", async () => {
      mockGenerateContent.mockRejectedValueOnce(new Error("API error"));

      await expect(suggestMissionTitle({ topic: "Science" })).rejects.toThrow("API error");
    });
  });

  describe("suggestEvaluationCriteria", () => {
    it("returns trimmed text when API returns valid response", async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: "  Evaluate understanding of key concepts and clarity of written responses.  ",
      });

      const result = await suggestEvaluationCriteria({
        summary: "Introduction to cells",
        activities: [{ title: "Write a summary", expectedOutput: "3 paragraphs" }],
      });

      expect(result).toBe(
        "Evaluate understanding of key concepts and clarity of written responses."
      );
      expect(mockGenerateContent).toHaveBeenCalledTimes(1);
    });

    it("calls API with correct model and no JSON schema", async () => {
      mockGenerateContent.mockResolvedValueOnce({ text: "Criteria text." });

      await suggestEvaluationCriteria({ topic: "History" });

      const call = mockGenerateContent.mock.calls[0][0];
      expect(call.model).toBe("gemini-3-flash-preview");
      expect(call.config).not.toHaveProperty("responseSchema");
      expect(call.config).not.toHaveProperty("responseMimeType");
      expect(call.config.thinkingConfig).toEqual({ thinkingBudget: 0 });
      expect(call.config.temperature).toBe(0.6);
    });

    it("includes summary, topic, and activities in prompt when provided", async () => {
      mockGenerateContent.mockResolvedValueOnce({ text: "Criteria here." });

      await suggestEvaluationCriteria({
        summary: "Lesson summary",
        topic: "Geography",
        activities: [
          { title: "Map exercise", expectedOutput: "Labeled map" },
          { title: "Short essay" },
        ],
      });

      const prompt = mockGenerateContent.mock.calls[0][0].contents.parts[0].text;
      expect(prompt).toContain("Summary: Lesson summary");
      expect(prompt).toContain("Topic: Geography");
      expect(prompt).toContain("Activities and expected outputs:");
      expect(prompt).toContain("- Map exercise: Labeled map");
      expect(prompt).toContain("- Short essay");
      expect(prompt).toContain("suggest short evaluation criteria");
    });

    it("returns empty string when API returns empty or whitespace", async () => {
      mockGenerateContent.mockResolvedValueOnce({ text: "" });

      const result = await suggestEvaluationCriteria({ topic: "Art" });

      expect(result).toBe("");
    });

    it("throws when API throws", async () => {
      mockGenerateContent.mockRejectedValue(new Error("Rate limited"));

      await expect(suggestEvaluationCriteria({ summary: "Test" })).rejects.toThrow(
        RATE_LIMIT_MESSAGE
      );
    });
  });
});
