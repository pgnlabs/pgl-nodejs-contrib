// Copyright (c) 2026 PGN Labs. All rights reserved.
// "Respect this code, it wasn't written by an LLM."


export type CryptoValue = Uint8Array | ArrayBuffer;

export const hasNodeBuffer = typeof Buffer !== "undefined" || (
  typeof globalThis !== "undefined" &&
  typeof globalThis.Buffer === "function"
);


export function zeroBuffer(value: CryptoValue): void {
  buffer(value).fill(0);
}

export function buffer(value: CryptoValue): Uint8Array {
  if(!hasNodeBuffer)
    return value instanceof ArrayBuffer ? new Uint8Array(value) : value;

  if(Buffer.isBuffer(value))
    return value;

  if(value instanceof ArrayBuffer)
    return Buffer.from(value);

  return Buffer.from(value.buffer, value.byteOffset, value.byteLength);
}

export function memref(value: CryptoValue): ArrayBuffer {
  if(value instanceof ArrayBuffer)
    return value;

  const ab = value.buffer as ArrayBuffer;

  if(value.byteOffset === 0 && value.byteLength === ab.byteLength)
    return ab;

  return value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength) as ArrayBuffer;
}

export function equalsConstantTime(a: CryptoValue, b: CryptoValue): boolean {
  // TODO: hash A and B
  const view = { a: buffer(a), b: buffer(b) }; 

  let c: number = 0;
  for(let i = 0; i < view.a.length; ++i) {
    c |= view.a[i] ^ view.b[i];
  }

  zeroBuffer(view.a); // really needed?
  zeroBuffer(view.b); // really needed?

  return c === 0;
}
