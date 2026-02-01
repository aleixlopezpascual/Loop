import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import App from "../App";

vi.mock("../services/supabase", () => ({
  supabase: {
    auth: {
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: vi.fn() } },
      }),
      signUp: vi.fn(),
      signInWithPassword: vi.fn(),
      signOut: vi.fn(),
    },
  },
  isSupabaseConfigured: true,
}));

/**
 * Smoke test: ensures the app mounts and renders without throwing.
 * Run with `npm run test` or `npm run test:run`.
 * Use `npm run test:build` to verify the app builds, or `npm run validate` for lint + tests + build.
 */
describe("App smoke", () => {
  it("mounts and shows the main app (Leko branding visible)", () => {
    render(<App />);
    // App shows "Leko" in header/content. If the app is broken, render or this will fail.
    expect(screen.getAllByText("Leko").length).toBeGreaterThan(0);
  });
});
