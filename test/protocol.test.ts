import { describe, expect, it } from "vitest";
import { isEditorOrigin } from "../src/protocol.js";

describe("isEditorOrigin", () => {
  const own = "https://site.example";

  it("lets the site's own origin and listed editors in", () => {
    expect(isEditorOrigin(own, own)).toBe(true);
    expect(isEditorOrigin("https://editor.example", own, ["https://editor.example"])).toBe(true);
    expect(isEditorOrigin("https://evil.example", own, ["https://editor.example"])).toBe(false);
  });

  it("lets editors on this machine in only under next dev", () => {
    expect(isEditorOrigin("http://localhost:8010", "http://localhost:8002", [], true)).toBe(true);
    expect(isEditorOrigin("http://127.0.0.1:8010", "http://localhost:8002", [], true)).toBe(true);
    expect(isEditorOrigin("http://localhost:8010", "http://localhost:8002", [], false)).toBe(false);
    expect(isEditorOrigin("https://localhost.evil.example", "http://localhost:8002", [], true)).toBe(false);
    expect(isEditorOrigin("null", "http://localhost:8002", [], true)).toBe(false);
  });
});
