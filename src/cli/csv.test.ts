import { describe, expect, test } from "vitest";
import { parseCsv } from "./csv.js";

describe("parseCsv", () => {
  test("plain rows", () => {
    expect(parseCsv("a,b,c\n1,2,3\n")).toEqual([
      ["a", "b", "c"],
      ["1", "2", "3"],
    ]);
  });

  test("quoted comma, quoted newline and escaped quote", () => {
    const text = 'a,b,c\n"x, y","line1\nline2","say ""hi"""\n';
    expect(parseCsv(text)).toEqual([
      ["a", "b", "c"],
      ["x, y", "line1\nline2", 'say "hi"'],
    ]);
  });

  test("CRLF line endings", () => {
    expect(parseCsv("a,b\r\n1,2\r\n3,4")).toEqual([
      ["a", "b"],
      ["1", "2"],
      ["3", "4"],
    ]);
  });

  test("CRLF inside quotes is kept", () => {
    expect(parseCsv('a\r\n"x\r\ny"\r\n')).toEqual([["a"], ["x\r\ny"]]);
  });

  test("strips a UTF-8 BOM", () => {
    expect(parseCsv("﻿a,b\n1,2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  test("empty cells and trailing comma", () => {
    expect(parseCsv("a,,c\n,,\n")).toEqual([
      ["a", "", "c"],
      ["", "", ""],
    ]);
  });

  test("empty input gives no rows", () => {
    expect(parseCsv("")).toEqual([]);
  });

  test("unterminated quote throws with the line number", () => {
    expect(() => parseCsv('a,b\n1,2\n"open,3\nmore')).toThrow(/line 3/);
  });
});

describe("parseCsv strictness", () => {
  test("text after a closing quote is an error with its line", () => {
    expect(() => parseCsv('a,b\n"x"y,z\n')).toThrow(/line 2/);
  });
  test("a closing quote followed by a comma, line end or file end is fine", () => {
    expect(parseCsv('"x",y\r\n"z"')).toEqual([["x", "y"], ["z"]]);
  });
});
