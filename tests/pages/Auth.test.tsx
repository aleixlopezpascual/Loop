import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import Auth from "../../pages/Auth";
import * as classroomService from "../../services/classroomService";

vi.mock("../../hooks/useAuth", () => ({
  useAuth: () => ({
    user: null,
    role: null,
    signIn: vi.fn(),
    signUp: vi.fn(),
  }),
}));

vi.mock("../../services/classroomService", () => ({
  getParentInviteByToken: vi.fn(),
  linkParentAfterInvite: vi.fn(),
}));

const validInvite = {
  id: "inv-1",
  parentId: "parent-1",
  childEmail: "child@test.com",
  childName: "Child",
  token: "faketoken",
  createdAt: 0,
};

function renderAuth(initialEntry = "/auth") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/auth" element={<Auth />} />
      </Routes>
    </MemoryRouter>
  );
}

describe("Auth page", () => {
  it("renders login form by default", () => {
    renderAuth("/auth");

    expect(screen.getByPlaceholderText(/name@example.com/i)).toBeInTheDocument();
    expect(screen.getAllByPlaceholderText(/••••••••/i)).toHaveLength(1);
    const loginButtons = screen.getAllByRole("button", { name: /Log in/i });
    expect(loginButtons).toHaveLength(2);
    const submitButton = loginButtons.find((button) => button.getAttribute("type") === "submit");
    expect(submitButton).toBeTruthy();
  });

  it("renders role selection and sign-up fields when switching to sign up", () => {
    renderAuth("/auth");

    fireEvent.click(screen.getByRole("button", { name: /Sign up/i }));

    expect(screen.getByText(/I am a Teacher/i)).toBeInTheDocument();
    expect(screen.getByText(/I am a Parent/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Teacher or parent name/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/name@example.com/i)).toBeInTheDocument();
    expect(screen.getAllByPlaceholderText(/••••••••/i)).toHaveLength(2);
    expect(screen.getByRole("button", { name: /Create account/i })).toBeInTheDocument();
  });
});

describe("Auth invite flow", () => {
  beforeEach(() => {
    vi.mocked(classroomService.getParentInviteByToken).mockReset();
  });

  it("with valid invite token shows create student account form and prefilled email", async () => {
    vi.mocked(classroomService.getParentInviteByToken).mockResolvedValue(validInvite);
    renderAuth("/auth?invite=faketoken");

    await waitFor(() => {
      expect(screen.getByText(/Create student account/i)).toBeInTheDocument();
    });

    expect(screen.getByDisplayValue("child@test.com")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Create account/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Log in to link it/i })).toBeInTheDocument();
  });

  it("invite flow then switch to log in shows back to create account for student", async () => {
    vi.mocked(classroomService.getParentInviteByToken).mockResolvedValue(validInvite);
    renderAuth("/auth?invite=faketoken");

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Log in to link it/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Log in to link it/i }));

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Back to create account for student/i })
      ).toBeInTheDocument();
    });
  });

  it("with invite token but invalid or missing invite shows error message", async () => {
    vi.mocked(classroomService.getParentInviteByToken).mockResolvedValue(null);
    renderAuth("/auth?invite=faketoken");

    await waitFor(() => {
      expect(screen.getByText(/This invite link is invalid or has expired/i)).toBeInTheDocument();
    });
  });

  it("when invite fails to load shows could not load invite", async () => {
    vi.mocked(classroomService.getParentInviteByToken).mockRejectedValue(
      new Error("Network error")
    );
    renderAuth("/auth?invite=faketoken");

    await waitFor(() => {
      expect(screen.getByText(/Could not load invite/i)).toBeInTheDocument();
    });
  });
});
