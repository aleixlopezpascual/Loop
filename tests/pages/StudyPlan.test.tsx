import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { AppProvider } from "../../App";
import StudyPlan from "../../pages/StudyPlan";
import { useAuth } from "../../hooks/useAuth";
import * as classroomService from "../../services/classroomService";
import type { PlannerEvent, Classroom, StudentReportProfile } from "../../types";

vi.mock("../../hooks/useAuth");
vi.mock("../../services/classroomService", () => ({
  getStudentMissions: vi.fn(),
  getTeacherClasses: vi.fn(),
  getClassMissions: vi.fn(),
  getPlannerEventsForStudent: vi.fn(),
  getPlannerEventsForTeacher: vi.fn(),
  getPlannerEventsForParent: vi.fn(),
  getStudentsForParent: vi.fn(),
  getStudentsForTeacher: vi.fn(),
  getStudentClasses: vi.fn(),
}));

const mockUseAuth = vi.mocked(useAuth);

function renderStudyPlan(initialEntry = "/study-plan") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AppProvider>
        <Routes>
          <Route path="/study-plan" element={<StudyPlan />} />
        </Routes>
      </AppProvider>
    </MemoryRouter>
  );
}

const sampleEvent: PlannerEvent = {
  id: "ev-1",
  creatorId: "user-1",
  studentId: null,
  classId: "class-1",
  type: "CLASS",
  title: "Math",
  day: "Mon",
  hour: 9,
  createdAt: Date.now(),
};

const sampleClass: Classroom = {
  id: "class-1",
  name: "Math 101",
  teacherId: "teacher-1",
  joinCode: "ABC123",
  createdAt: Date.now(),
};

const sampleStudent: StudentReportProfile = {
  userId: "student-1",
  name: "Alice",
  email: "alice@test.com",
  classIds: ["class-1"],
};

describe("StudyPlan", () => {
  beforeEach(() => {
    vi.mocked(classroomService.getStudentMissions).mockResolvedValue([]);
    vi.mocked(classroomService.getClassMissions).mockResolvedValue([]);
    vi.mocked(classroomService.getPlannerEventsForStudent).mockResolvedValue([]);
    vi.mocked(classroomService.getPlannerEventsForTeacher).mockResolvedValue([]);
    vi.mocked(classroomService.getPlannerEventsForParent).mockResolvedValue([]);
    vi.mocked(classroomService.getStudentClasses).mockResolvedValue([]);
    vi.mocked(classroomService.getTeacherClasses).mockResolvedValue([]);
    vi.mocked(classroomService.getStudentsForTeacher).mockResolvedValue([]);
    vi.mocked(classroomService.getStudentsForParent).mockResolvedValue([]);
  });

  describe("student view", () => {
    beforeEach(() => {
      mockUseAuth.mockReturnValue({
        user: { id: "student-1" },
        profile: { name: "Student" },
        role: "STUDENT",
        loading: false,
        signOutUser: vi.fn(),
      } as ReturnType<typeof mockUseAuth>);
    });

    it("renders sidebar with Filter by and My classes", async () => {
      vi.mocked(classroomService.getStudentClasses).mockResolvedValue([
        { classId: "c1", className: "Math" },
      ]);
      renderStudyPlan();

      await waitFor(() => {
        expect(screen.getByText(/Filter by/i)).toBeInTheDocument();
      });

      expect(screen.getByText(/My classes/i)).toBeInTheDocument();
      expect(screen.getByText(/Event types/i)).toBeInTheDocument();
      expect(screen.getByText("Math")).toBeInTheDocument();
    });

    it("shows No classes yet when student has no classes", async () => {
      vi.mocked(classroomService.getStudentClasses).mockResolvedValue([]);
      renderStudyPlan();

      await waitFor(() => {
        expect(screen.getByText(/No classes yet/i)).toBeInTheDocument();
      });
    });

    it("shows Select all and Clear all for classes and event types", async () => {
      vi.mocked(classroomService.getStudentClasses).mockResolvedValue([
        { classId: "c1", className: "Math" },
      ]);
      renderStudyPlan();

      await waitFor(() => {
        expect(screen.getByText("Math")).toBeInTheDocument();
      });

      expect(screen.getAllByRole("button", { name: /Select all/i }).length).toBeGreaterThanOrEqual(
        1
      );
      expect(screen.getAllByRole("button", { name: /Clear all/i }).length).toBeGreaterThanOrEqual(
        1
      );
    });
  });

  describe("teacher view", () => {
    beforeEach(() => {
      mockUseAuth.mockReturnValue({
        user: { id: "teacher-1" },
        profile: { name: "Teacher" },
        role: "TEACHER",
        loading: false,
        signOutUser: vi.fn(),
      } as ReturnType<typeof mockUseAuth>);
      vi.mocked(classroomService.getTeacherClasses).mockResolvedValue([sampleClass]);
      vi.mocked(classroomService.getStudentsForTeacher).mockResolvedValue([sampleStudent]);
    });

    it("renders sidebar with Classes, Event types, and Students", async () => {
      renderStudyPlan();

      await waitFor(() => {
        expect(screen.getByText(/Filter by/i)).toBeInTheDocument();
      });

      await waitFor(() => {
        expect(screen.getByText("Math 101")).toBeInTheDocument();
      });

      expect(screen.getAllByText(/Classes/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/Event types/i)).toBeInTheDocument();
      expect(screen.getByText(/Students/i)).toBeInTheDocument();
      expect(screen.getByText("Alice")).toBeInTheDocument();
    });

    it("shows Extracurricular, Sick Day, Doctor Appointment in event types", async () => {
      renderStudyPlan();

      await waitFor(() => {
        expect(screen.getByText(/Event types/i)).toBeInTheDocument();
      });

      expect(screen.getByText(/Extracurricular/i)).toBeInTheDocument();
      expect(screen.getByText(/Sick Day/i)).toBeInTheDocument();
      expect(screen.getByText(/Doctor Appointment/i)).toBeInTheDocument();
    });

    it("renders calendar week view", async () => {
      renderStudyPlan();

      await waitFor(() => {
        expect(screen.getByText("Math 101")).toBeInTheDocument();
      });

      await waitFor(() => {
        expect(screen.getByText("Mon")).toBeInTheDocument();
      });
    });
  });

  describe("parent view", () => {
    beforeEach(() => {
      mockUseAuth.mockReturnValue({
        user: { id: "parent-1" },
        profile: { name: "Parent" },
        role: "PARENT",
        loading: false,
        signOutUser: vi.fn(),
      } as ReturnType<typeof mockUseAuth>);
      vi.mocked(classroomService.getStudentsForParent).mockResolvedValue([
        { userId: "child-1", name: "Child One", email: "c1@test.com", classIds: ["c1"] },
      ]);
      vi.mocked(classroomService.getStudentClasses).mockResolvedValue([
        { classId: "c1", className: "Science" },
      ]);
      vi.mocked(classroomService.getPlannerEventsForParent).mockResolvedValue([]);
    });

    it("renders sidebar with Child's classes and Event types after selecting child", async () => {
      renderStudyPlan();

      await waitFor(() => {
        expect(screen.getByText(/Filter by/i)).toBeInTheDocument();
      });

      expect(screen.getByText(/Child'?s classes/i)).toBeInTheDocument();

      await waitFor(() => {
        expect(screen.getByText("Science")).toBeInTheDocument();
      });

      expect(screen.getByText(/Event types/i)).toBeInTheDocument();
    });
  });

  describe("loading and empty states", () => {
    beforeEach(() => {
      mockUseAuth.mockReturnValue({
        user: { id: "student-1" },
        profile: { name: "Student" },
        role: "STUDENT",
        loading: false,
        signOutUser: vi.fn(),
      } as ReturnType<typeof mockUseAuth>);
    });

    it("shows Loading while fetching data", () => {
      vi.mocked(classroomService.getPlannerEventsForStudent).mockImplementation(
        () => new Promise(() => {})
      );
      vi.mocked(classroomService.getStudentMissions).mockImplementation(
        () => new Promise(() => {})
      );
      renderStudyPlan();

      expect(screen.getByText(/Loading/i)).toBeInTheDocument();
    });

    it("hides Loading after data loads", async () => {
      renderStudyPlan();

      await waitFor(() => {
        expect(screen.queryByText(/Loading/i)).not.toBeInTheDocument();
      });
    });
  });

  describe("filter interactions", () => {
    beforeEach(() => {
      mockUseAuth.mockReturnValue({
        user: { id: "teacher-1" },
        profile: { name: "Teacher" },
        role: "TEACHER",
        loading: false,
        signOutUser: vi.fn(),
      } as ReturnType<typeof mockUseAuth>);
      vi.mocked(classroomService.getTeacherClasses).mockResolvedValue([
        { ...sampleClass, id: "c1", name: "Class A" },
        { ...sampleClass, id: "c2", name: "Class B" },
      ]);
      vi.mocked(classroomService.getStudentsForTeacher).mockResolvedValue([sampleStudent]);
      vi.mocked(classroomService.getPlannerEventsForTeacher).mockResolvedValue([
        { ...sampleEvent, id: "e1", classId: "c1", title: "Event A" },
        { ...sampleEvent, id: "e2", classId: "c2", title: "Event B" },
      ]);
    });

    it("Select all and Clear all for event types are clickable", async () => {
      renderStudyPlan();

      await waitFor(() => {
        expect(screen.getByText(/Event types/i)).toBeInTheDocument();
      });

      const clearAllButtons = screen.getAllByRole("button", { name: /Clear all/i });
      fireEvent.click(clearAllButtons[1]);

      await waitFor(() => {
        const extracurricularRow = screen.getByText(/Extracurricular/i).closest("[role='button']");
        expect(extracurricularRow).toBeInTheDocument();
        expect(extracurricularRow).toHaveClass("opacity-60");
      });

      const selectAllButtons = screen.getAllByRole("button", { name: /Select all/i });
      fireEvent.click(selectAllButtons[1]);

      await waitFor(() => {
        const extracurricularRow = screen.getByText(/Extracurricular/i).closest("[role='button']");
        expect(extracurricularRow).toHaveClass("bg-[#3e2723]/5");
      });
    });
  });
});
