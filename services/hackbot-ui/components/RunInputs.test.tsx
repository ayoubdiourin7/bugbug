import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useEnvironment } from "@/lib/use-environment";
import { RunInputs } from "./RunInputs";

vi.mock("@/lib/use-environment", () => ({ useEnvironment: vi.fn() }));

function show(
  inputs: Record<string, unknown>,
  environment: "production" | "staging" = "production"
) {
  vi.mocked(useEnvironment).mockReturnValue(environment);
  return render(<RunInputs inputs={inputs} />).container;
}

afterEach(cleanup);

describe("RunInputs", () => {
  it("labels the inputs and leaves out the ones that weren't set", () => {
    const container = show({
      bug_id: 1900001,
      model: null,
      max_turns: 0,
      run_try_push: false,
    });
    const labels = [...container.querySelectorAll("dt")].map(
      (label) => label.textContent
    );
    expect(labels).toEqual(["Bug ID", "Max Turns", "Run Try Push"]);
    expect(screen.getByText("0")).toBeTruthy();
    expect(screen.getByText("no")).toBeTruthy();
  });

  it("links the bug, the revision and the parent run", () => {
    show({ bug_id: 1900001, revision_id: 354214, parent_run_id: "run-1" });
    const href = (name: string) =>
      screen.getByRole("link", { name }).getAttribute("href");
    expect(href("1900001")).toBe(
      "https://bugzilla.mozilla.org/show_bug.cgi?id=1900001"
    );
    expect(href("D354214")).toBe(
      "https://phabricator.services.mozilla.com/D354214"
    );
    expect(href("run-1")).toBe("/runs/run-1");
  });

  it("names the revision without a link outside production", () => {
    show({ revision_id: 354214 }, "staging");
    expect(screen.getByText("D354214").closest("a")).toBeNull();
  });

  it("shows long text as it was sent, with its JSON and line breaks", () => {
    const comment = '@hackbot use **this**:\n```json\n{"a": 1}\n```';
    const container = show({ comment });
    expect(container.querySelector("pre")?.textContent).toBe(comment);
  });

  it("keeps task names as they are", () => {
    show({ failure_tasks: { "build-linux64/opt": "abc123" } });
    expect(screen.getByText("build-linux64/opt: abc123")).toBeTruthy();
  });

  it("shows a dash when nothing was set", () => {
    expect(show({ model: null }).textContent).toBe("—");
  });
});
