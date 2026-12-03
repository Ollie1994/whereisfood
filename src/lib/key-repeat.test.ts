import { describe, expect, it, vi } from "vitest";
import { cancelKeyRepeat } from "@/lib/key-repeat";

// The predicate alone; that each popup listens with it is the browser check's (the PR for #569).
describe("cancelKeyRepeat", () => {
  it("cancels a repeated key-down", () => {
    const preventDefault = vi.fn();
    cancelKeyRepeat({ repeat: true, preventDefault });
    expect(preventDefault).toHaveBeenCalledOnce();
  });

  it("leaves a first key-down alone", () => {
    const preventDefault = vi.fn();
    cancelKeyRepeat({ repeat: false, preventDefault });
    expect(preventDefault).not.toHaveBeenCalled();
  });
});
