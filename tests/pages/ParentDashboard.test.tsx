import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import ParentDashboard from "../../pages/ParentDashboard";
import * as classroomService from "../../services/classroomService";

vi.mock("../../hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: "parent-1" },
    profile: { name: "Test Parent" },
    signOutUser: vi.fn(),
  }),
}));

vi.mock("../../services/classroomService", () => ({
  getStudentsForParent: vi.fn(),
  createChildInvite: vi.fn(),
}));

function renderParentDashboard(initialEntry = "/parent") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/parent" element={<ParentDashboard />} />
      </Routes>
    </MemoryRouter>
  );
}

describe("ParentDashboard", () => {
  beforeEach(() => {
    vi.mocked(classroomService.getStudentsForParent).mockReset();
  });

  it("renders My children and Add a child", async () => {
    vi.mocked(classroomService.getStudentsForParent).mockResolvedValue([]);
    renderParentDashboard();

    await waitFor(() => {
      expect(screen.getByText(/My children/i)).toBeInTheDocument();
    });

    expect(screen.getByRole("button", { name: /Add a child/i })).toBeInTheDocument();
    expect(screen.queryByText(/Loading/i)).not.toBeInTheDocument();
  });

  it("shows empty state when no children linked", async () => {
    vi.mocked(classroomService.getStudentsForParent).mockResolvedValue([]);
    renderParentDashboard();

    await waitFor(() => {
      expect(
        screen.getByText(
          /No children linked yet. Add a child to send them an invite link to join Loop./i
        )
      ).toBeInTheDocument();
    });
  });

  it("shows student list when children are linked", async () => {
    vi.mocked(classroomService.getStudentsForParent).mockResolvedValue([
      {
        userId: "s1",
        name: "Student One",
        email: "s1@test.com",
        classIds: [],
      },
      {
        userId: "s2",
        name: "Student Two",
        email: "s2@test.com",
        classIds: ["class-1"],
      },
    ]);
    renderParentDashboard();

    await waitFor(() => {
      expect(screen.getByText("Student One")).toBeInTheDocument();
    });

    expect(screen.getByText("s1@test.com")).toBeInTheDocument();
    expect(screen.getByText("Student Two")).toBeInTheDocument();
    expect(screen.getByText("s2@test.com")).toBeInTheDocument();
  });
});
