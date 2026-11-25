import { describe, expect, test } from "vitest";
import { formatTable } from "./table.js";

describe("formatTable", () => {
  test("pads columns and draws a dashed line under the header", () => {
    const out = formatTable(["name", "n"], [["alice", "1"], ["bo", "22"]]);
    expect(out.split("\n")).toEqual(["name   n", "-----  --", "alice  1", "bo     22"]);
  });

  test("uses only plain ASCII", () => {
    const out = formatTable(["a"], [["x"]]);
    expect(/^[\x20-\x7e\n]*$/.test(out)).toBe(true);
  });

  test("header only when there are no rows", () => {
    expect(formatTable(["a", "bb"], [])).toBe("a  bb\n-  --");
  });
});

test("formatTable handles very many rows without overflowing the stack", () => {
  const rows = Array.from({ length: 200_000 }, (_, i) => [`r${i}`, "m1"]);
  expect(() => formatTable(["recipient", "message"], rows)).not.toThrow();
});
