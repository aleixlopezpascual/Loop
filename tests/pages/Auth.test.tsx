import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Auth from "../../pages/Auth";

vi.mock("../../hooks/useAuth", () => ({
  useAuth: () => ({
    user: null,
    role: null,
    signIn: vi.fn(),
    signUp: vi.fn(),
  }),
}));

describe("Auth page", () => {
  it("renders login form by default", () => {
    render(
      <MemoryRouter>
        <Auth />
      </MemoryRouter>
    );

    expect(screen.getByPlaceholderText(/name@example.com/i)).toBeInTheDocument();
    expect(screen.getAllByPlaceholderText(/••••••••/i)).toHaveLength(1);
    const loginButtons = screen.getAllByRole("button", { name: /Log in/i });
    expect(loginButtons).toHaveLength(2);
    const submitButton = loginButtons.find((button) => button.getAttribute("type") === "submit");
    expect(submitButton).toBeTruthy();
  });

  it("renders role selection and sign-up fields when switching to sign up", () => {
    render(
      <MemoryRouter>
        <Auth />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("button", { name: /Sign up/i }));

    expect(screen.getByText(/I am a Teacher/i)).toBeInTheDocument();
    expect(screen.getByText(/I am a Student/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Teacher or student name/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/name@example.com/i)).toBeInTheDocument();
    expect(screen.getAllByPlaceholderText(/••••••••/i)).toHaveLength(2);
    expect(screen.getByRole("button", { name: /Create account/i })).toBeInTheDocument();
  });
});
