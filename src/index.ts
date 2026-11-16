export const version = "0.0.0";

export type * from "./core/types.js";
export { analyze, scoreClick } from "./core/analyze.js";
export { defaultConfig, resolveConfig } from "./core/config.js";
export { InvalidClickError, validateClick } from "./core/normalize.js";
