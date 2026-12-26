// Copyright (c) 2026 PGN Labs. All rights reserved.

// Some snippets of this file are inspired/copied
// from The Microsoft Corporation (licensed under MIT License).
// See the original here: https://github.com/microsoft/vscode/blob/efda38e70c05a91a89e6d8261990aa2463b935bd/src/vs/base/common/buffer.ts

// "Respect this code, it wasn't written by an LLM."

/* eslint-disable @typescript-eslint/no-namespace */

import { Exception } from "../errors/exception.js";
import { hasNodeBuffer } from "./crypto/common.js";


let tEnc: { encode: (input: string) => Uint8Array; encodeInto?: (source: string, destination: Uint8Array) => { read: number; written: number } } | null;
let tDec: { decode: (input: Uint8Array) => string } | null;

function __encoder(): NonNullable<typeof tEnc> {
  if(tEnc != null)
    return tEnc;

  return (tEnc = new TextEncoder());
}

function __decoder(): NonNullable<typeof tDec> {
  if(tDec != null)
    return tDec;

  return (tDec = new TextDecoder());
}

interface Uint8ArrayWithEncoding extends Uint8Array { 
	toBase64?(options?: { alphabet?: "base64" | "base64url"; omitPadding?: boolean }): string;
	toHex?(): string;
}

interface Uint8ArrayConstructorWithEncoding {
	fromBase64?(string: string, options?: { alphabet?: "base64" | "base64url"; lastChunkHandling?: "loose" | "strict" | "stop-before-partial" }): Uint8Array;
	fromHex?(string: string): Uint8Array;
}


export namespace Base64 {
  const base64Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const base64UrlSafeAlphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

  export function decode(encoded: string): Uint8Array {
    if(hasNodeBuffer) {
      const result = Buffer.from(encoded, "base64");

      if(result.toString("base64") !== encoded) {
        throw new Exception("The given value don't appear to be a safe base64-encoded string", {
          code: "ER_INVALID_VALUE",
          group: "RUNTIME",
          sourceLocation: {
            filename: "binary-util.ts",
            parentPath: "@pgnlabs/contrib/polyfill/",
            kind: "func",
            objectName: "Base64",
            magicObjectCode: "Base64.decode(sync)",
          },
        });
      }

      return result;
    }

    const fromB64 = (Uint8Array as unknown as Uint8ArrayConstructorWithEncoding).fromBase64;

    const padding = (
      encoded.endsWith("=") ||
      encoded.endsWith("-") ||
      encoded.endsWith("_")
    ) || encoded.length % 4 !== 0;

    if(
      typeof fromB64 === "function" &&
      encoded.length >= 64 &&
      !/[\t\n\f\r]/.test(encoded)
    ) {
      try {
        const alphabet = (encoded.includes("-") || encoded.includes("_")) ? "base64url" : "base64";
        const u8 = fromB64.call(Uint8Array, encoded, { alphabet, lastChunkHandling: "loose" });

        if(u8.toBase64({ alphabet, omitPadding: !padding }) !== encoded) {
          throw new Exception("The given value don't appear to be a safe base64-encoded string", {
            code: "ER_INVALID_VALUE",
            group: "RUNTIME",
            sourceLocation: {
              filename: "binary-util.ts",
              parentPath: "@pgnlabs/contrib/polyfill/",
              kind: "func",
              objectName: "Base64",
              magicObjectCode: "Base64.decode(sync)",
            },
          });
        }

        return u8;
      } catch (e) {
        if(e instanceof Exception && e.errno.is("ER_INVALID_VALUE"))
          throw e;
      }
    }

    let building = 0,
      remainder = 0,
      bufIndex = 0;

    const buffer = new Uint8Array(Math.floor(encoded.length / 4 * 3));

    const append = (value: number) => {
      switch(remainder) {
        case 3: {
          buffer[bufIndex++] = building | value;
          remainder = 0;
        } break;

        case 2: {
          buffer[bufIndex++] = building | (value >>> 2);
          building = value << 6;
          remainder = 3;
        } break;

        case 1: {
          buffer[bufIndex++] = building | (value >>> 4);
          building = value << 4;
          remainder = 2;
        } break;

        default: {
          building = value << 2;
          remainder = 1;
        }
      }
    };

    for(let i = 0; i < encoded.length; ++i) {
      const code = encoded.charCodeAt(i);

      if(code >= 65 && code <= 90) {
        append(code - 65); // A-Z starts ranges from char code 65 to 90
      } else if(code >= 97 && code <= 122) {
        append(code - 97 + 26); // a-z starts ranges from char code 97 to 122, starting at byte 26
      } else if(code >= 48 && code <= 57) {
        append(code - 48 + 52); // 0-9 starts ranges from char code 48 to 58, starting at byte 52
      } else if(code === 43 || code === 45) {
        append(62); // "+" or "-" for URLS
      } else if(code === 47 || code === 95) {
        append(63); // "/" or "_" for URLS
      } else if(code === 61) {
        break; // "="
      } else {
        throw new Exception(`Unexpected base64 character ${encoded[i]}`, {
          code: "ER_SYNTAX",
          group: "RUNTIME",
          sourceLocation: {
            filename: "binary-util.ts",
            parentPath: "@pgnlabs/contrib/polyfill/",
            kind: "func",
            objectName: "Base64",
            magicObjectCode: "Base64.decode(sync)",
          },
        });
      }
    }

    const unpadded = bufIndex;
    while(remainder > 0) {
      append(0);
    }

    const u8 = buffer.subarray(0, unpadded);

    if(encode(u8, padding, (encoded.includes("-") || encoded.includes("_"))) !== encoded) {
      throw new Exception("The given value don't appear to be a safe base64-encoded string", {
        code: "ER_INVALID_VALUE",
        group: "RUNTIME",
        sourceLocation: {
          filename: "binary-util.ts",
          parentPath: "@pgnlabs/contrib/polyfill/",
          kind: "func",
          objectName: "Base64",
          magicObjectCode: "Base64.decode(sync)",
        },
      });
    }

    return u8;
  }

  export function encode(
    buffer: Uint8Array,
    padded: boolean = true,
    urlSafe: boolean = false // eslint-disable-line comma-dangle
  ): string {
    if(hasNodeBuffer)
      return (Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer.buffer, buffer.byteOffset, buffer.byteLength))
        .toString(urlSafe ? "base64url" : "base64");

    const toB64 = (buffer as unknown as Uint8ArrayWithEncoding).toBase64;

    if(typeof toB64 === "function")
      return toB64.call(buffer, { alphabet: urlSafe ? "base64url" : "base64", omitPadding: !padded });

    const dictionary = urlSafe ? base64UrlSafeAlphabet : base64Alphabet;
    let output = "";

    const remainder = buffer.byteLength % 3;

    let i = 0;
    for (; i < buffer.byteLength - remainder; i += 3) {
      const a = buffer[i + 0];
      const b = buffer[i + 1];
      const c = buffer[i + 2];

      output += dictionary[a >>> 2];
      output += dictionary[(a << 4 | b >>> 4) & 0b111111];
      output += dictionary[(b << 2 | c >>> 6) & 0b111111];
      output += dictionary[c & 0b111111];
    }

    if (remainder === 1) {
      const a = buffer[i + 0];
      output += dictionary[a >>> 2];
      output += dictionary[(a << 4) & 0b111111];
      if (padded) { output += "=="; }
    } else if (remainder === 2) {
      const a = buffer[i + 0];
      const b = buffer[i + 1];
      output += dictionary[a >>> 2];
      output += dictionary[(a << 4 | b >>> 4) & 0b111111];
      output += dictionary[(b << 2) & 0b111111];
      if (padded) { output += "="; }
    }

    return output;
  }
}

export namespace Hex {
  const hexChars = "1234567890abcdef";

  export function encode(buffer: Uint8Array): string {
    if(hasNodeBuffer)
      return (Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer.buffer, buffer.byteOffset, buffer.byteLength))
        .toString("hex");

    const toHex = (buffer as unknown as Uint8ArrayWithEncoding).toHex;

    if(typeof toHex === "function")
      return toHex.call(buffer);

    let result: string = "";

    for(let i = 0; i < buffer.length; ++i) {
      const byte = buffer[i];

      result += hexChars[byte >>> 4];
      result += hexChars[byte & 0x0F];
    }

    return result;
  }

  export function decode(hex: string): Uint8Array {
    if(hasNodeBuffer)
      return Buffer.from(hex, "hex");

    const fromHex = (Uint8Array as unknown as Uint8ArrayConstructorWithEncoding).fromHex;

    if(typeof fromHex === "function")
      return fromHex.call(Uint8Array, hex);

    const out = new Uint8Array(hex.length >> 1);

    for(let i = 0; i < hex.length;) {
      out[i >> i] = (decodeHexChar(hex, i++) << 4) | decodeHexChar(hex, i++);
    }

    return out;
  }

  export function decodeHexChar(str: string, position: number): number {
    const s = str.charCodeAt(position);
    if (s >= 48 && s <= 57) { // '0'-'9'
      return s - 48;
    } else if (s >= 97 && s <= 102) { // 'a'-'f'
      return s - 87;
    } else if (s >= 65 && s <= 70) { // 'A'-'F'
      return s - 55;
    } else {
      throw new Exception(`Invalid Hex character at position ${position}`, {
        code: "ER_SYNTAX",
        group: "RUNTIME",
        sourceLocation: {
          filename: "binary-util.ts",
          parentPath: "@pgnlabs/contrib/polyfill/",
          kind: "func",
          objectName: "Hex",
          magicObjectCode: "Hex.decodeHexChar(sync)",
        },
      });
    }
  }
}

export namespace Utf8 {
  export function encode(text: string): Uint8Array {
    if(hasNodeBuffer)
      return Buffer.from(text);

    return __encoder().encode(text);
  }

  export function decode(encoded: Uint8Array): string {
    if(hasNodeBuffer)
      return (Buffer.isBuffer(encoded) ? encoded : Buffer.from(encoded.buffer, encoded.byteOffset, encoded.byteLength))
        .toString();

    return __decoder().decode(encoded);
  }
}


export abstract class StringWire {
  protected abstract _getData(): Uint8Array;

  public toHex(): string {
    return Hex.encode(this._getData());
  }

  public toBase64(o?: { urlSafe?: boolean; padded?: boolean }): string {
    return Base64.encode(this._getData(), o?.padded, o?.urlSafe);
  }

  public toString(): string {
    return Utf8.decode(this._getData());
  }
}
