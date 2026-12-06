
/** @type {import('jest').Config} */
const config = {
  testMatch: ["<rootDir>/dist/**/*.spec.js"],
  // preset: "ts-jest/presets/default-esm",
  // extensionsToTreatAsEsm: [".ts"],
  // moduleNameMapper: {
  //   "^(\\.{1,2}/.*)\\.js$": "$1",
  // },
  // transform: {
  //   "^.+\\.tsx?$": [
  //     "ts-jest",
  //     { useESM: true },
  //   ],
  // },
};


export default config;
