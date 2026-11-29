import { expect, test } from "vitest";
import { version } from "./index.js";

test("version is set", () => {
  expect(version).toBe("0.1.1");
});
