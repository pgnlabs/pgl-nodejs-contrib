// Copyright (c) 2026 PGN Labs. All rights reserved.

export function fmtObj(name: string, obj: unknown): string {
  const dtype = typeof obj;
  const shouldQuote = dtype === "string";

  if(typeof obj === "number" && Number.isSafeInteger(obj)) {
    obj = "0x" + obj.toString(16).toUpperCase();
  }

  return `(name=${name} dtype=${dtype} raw=${shouldQuote ? "'" : ""}${String(obj)}${shouldQuote ? "'" : ""})`;
}
