import React from "react";
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import Pet from "../../components/Pet";

describe("Pet", () => {
  it("renders container and SVG with default props", () => {
    const { container } = render(<Pet />);
    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper).toBeInTheDocument();
    expect(wrapper.tagName).toBe("DIV");
    const svg = container.querySelector("svg");
    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute("viewBox", "0 0 200 200");
  });

  it("applies size classes for xs, sm, md, lg, xl", () => {
    const sizes = ["xs", "sm", "md", "lg", "xl"] as const;
    const expectedClasses = {
      xs: "w-8 h-8",
      sm: "w-16 h-16",
      md: "w-32 h-32",
      lg: "w-48 h-48",
      xl: "w-72 h-72",
    };
    for (const size of sizes) {
      const { container } = render(<Pet size={size} />);
      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper.className).toContain(expectedClasses[size]);
    }
  });

  it("applies animate-beak when mood is TALKING", () => {
    const { container } = render(<Pet mood="TALKING" />);
    const beakGroup = container.querySelector(".animate-beak");
    expect(beakGroup).toBeInTheDocument();
  });

  it("does not apply animate-beak when mood is HAPPY or SLEEPING", () => {
    const { container: c1 } = render(<Pet mood="HAPPY" />);
    const { container: c2 } = render(<Pet mood="SLEEPING" />);
    expect(c1.querySelector(".animate-beak")).toBeNull();
    expect(c2.querySelector(".animate-beak")).toBeNull();
  });

  it("applies custom className to root div", () => {
    const { container } = render(<Pet className="custom-class" />);
    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper.className).toContain("custom-class");
  });
});
