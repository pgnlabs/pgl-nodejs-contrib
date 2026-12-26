// Copyright (c) 2026 PGN Labs. All rights reserved.

import { type CryptoValue, buffer } from "../../polyfill/crypto/common.js";
import { DisposedException } from "../../errors/disposed.exception.js";
import { Exception } from "../../errors/exception.js";
import { type IDisposable } from "../../disposable.js";
import { Utf8 } from "../../polyfill/binary-util.js";
import { protoInt64 } from "../../vendor/protobuf/proto-int64.js";


export interface IReader {
  read(): Uint8Array;
  read(length: number): Uint8Array;
}


export type BinaryReaderInitOptions = {
  stringEncoding?: "utf8" | "base64" | "base64url" | "hex";
};

export class BinaryReader implements IReader, IDisposable {
  readonly #originalLen: number;

  #cursor: number;
  #disposed: boolean;
  #buffer: Uint8Array;
  #stack: { buffer: Uint8Array; end: number }[];

  public constructor( data: CryptoValue ) {
    this.#buffer = buffer(data);
    this.#originalLen = this.#buffer.length;
    this.#cursor = 0;
    
    this.#stack = [];
    this.#disposed = false;
  }

  /** Returns the current zero-based index of buffer (cursor position) */
  public get offset(): number {
    return this.#cursor;
  }

  public get remaining(): number {
    return this.#originalLen - this.#cursor;
  }

  public get eof(): boolean {
    return this.remaining === 0;
  }

  public get staticByteLength(): number {
    return this.#originalLen;
  }

  public get readable(): boolean {
    return !this.#disposed && this.remaining > 0;
  }

  public slice(start: number, end?: number): BinaryReader {
    this.#checkDisposed();
    end ??= this.remaining;

    if(end - start > this.remaining) {
      throw new RangeError("[BinaryReader] Unexpected end of buffer");
    }

    return new BinaryReader( this.#buffer.subarray(this.#cursor + start, this.#cursor + end) );
  }

  public reverse(): this {
    this.#checkDisposed();

    this.#buffer.reverse();

    return this;
  }

  public read(length?: number): Uint8Array {
    this.#checkDisposed();
    length ??= this.remaining;

    if(length < 0) {
      throw new RangeError("[BinaryReader] Length to consume cannot be negative");
    }

    if(this.#cursor + length > this.#buffer.length) {
      throw new RangeError("[BinaryReader] Unexpected end of buffer");
    }

    const result = this.#buffer.subarray(
      this.#cursor,
      this.#cursor + length // eslint-disable-line comma-dangle
    );

    this.#cursor += length;

    return result;
  }

  public fork(length?: number): this {
    this.#checkDisposed();
    length ??= this.uint32();

    if(length > this.remaining) {
      throw new RangeError("[BinaryReader] Unexpected end of buffer");
    }

    this.#stack.push({
      buffer: this.#buffer,
      end: this.#cursor + length,
    });

    this.#buffer = this.read(length);
    this.#cursor = 0;

    return this;
  }

  public join(): this {
    this.#checkDisposed();

    const parent = this.#stack.pop();

    if(!parent) {
      throw new Error("[BinaryReader] Invalid state: fork stack empty");
    }

    if(!this.eof) {
      throw new Error("[BinaryReader] Nested reader was not fully consumed");
    }

    this.#buffer = parent.buffer;
    this.#cursor = parent.end;

    return this;
  }

  public uint8(): number {
    this.#checkDisposed();

    return this.read(1)[0];
  }

  public bool(): boolean {
    return this.uint8() !== 0;
  }

  public uint32(): number {
    this.#checkDisposed();

    let value: number = 0;
    let shift: number = 0;

    while(true) {
      const byte = this.uint8();

      value |= (byte & 0x7F) << shift;

      if((byte & 0x80) === 0)
        break;

      shift += 7;

      if(shift >= 35) {
        throw new Error("[BinaryReader] Invalid unsigned 32-bits integer");
      }
    }

    return value >>> 0;
  }

  public uint64(): bigint {
    this.#checkDisposed();

    let value: bigint = 0n;
    let shift: bigint = 0n;

    for(let i = 0; i < 10; ++i) {
      const byte = this.uint8();

      value |= BigInt(byte & 0x7F) << shift;

      if((byte & 0x80) === 0)
        return value;

      shift += 7n;
    }

    throw new Exception("Invalid unsigned 64-bits integer", {
      code: "ER_INVALID_TYPE",
      group: "VALIDATION",
      sourceLocation: {
        filename: "reader.ts",
        parentPath: "core/protocol/binary/",
        kind: "method",
        objectName: "BinaryReader",
        magicObjectCode: "BinaryReader.#readVarint64(sync)",
      },
    });
  }

  public protoUint64(): bigint {
    const [lo, hi] = this.#readVarint64();

    return protoInt64.uDec(lo, hi);
  }

  public bytes(): Uint8Array {
    return this.read(this.uint32());
  }

  public string(): string {
    return Utf8.decode(this.bytes());
  }

  public skip(length: number): this {
    this.read(length);
    return this;
  }

  public peek(length?: number): Uint8Array {
    this.#checkDisposed();
    length ??= this.remaining;

    if(this.#cursor + length > this.#buffer.length) {
      throw new RangeError("[BinaryReader] Unexpected end of buffer");
    }

    return this.#buffer.subarray(
      this.#cursor,
      this.#cursor + length // eslint-disable-line comma-dangle
    );
  }

  public dispose(): void {
    if( !this.#disposed ) {
      this.#disposed = true;

      this.#buffer.fill(0);
      this.#buffer = null!;
      this.#cursor = this.#originalLen;
      this.#stack = [];
    }
  }

  #readVarint64(): readonly [lo: number, hi: number] {
    this.#checkDisposed();

    let lo: number = 0;
    let hi: number = 0;

    // First 5 bytes contain bits 0..34
    for(let i = 0; i < 28; i += 7) {
      const byte = this.uint8();

      if(i < 28) {
        lo |= (byte & 0x7F) << i;
      }

      if((byte & 0x80) === 0)
        return [lo | 0, hi | 0];
    }

    { // Fifth byte: bits 28..34
      const byte = this.uint8();

      lo |= (byte & 0x7F) << 28;
      hi |= (byte & 0x70) >>> 4;

      if((byte & 0x80) === 0)
        return [lo | 0, hi | 0];

      // Bytes 6..9: bits 35..62
      for(let i = 3; i < 31; i += 7) {
        const byte = this.uint8();

        hi |= (byte & 0x7F) << i;

        if((byte & 0x80) === 0)
          return [lo | 0, hi | 0];
      }
    }

    // Tenth byte may contain only bit 63
    const byte = this.uint8();

    if((byte & 0x80) !== 0 && (byte & 0x7E) !== 0) {
      throw new Exception("Invalid unsigned 64-bits integer", {
        code: "ER_INVALID_TYPE",
        group: "VALIDATION",
        sourceLocation: {
          filename: "reader.ts",
          parentPath: "core/protocol/binary/",
          kind: "method",
          objectName: "BinaryReader",
          magicObjectCode: "BinaryReader.#readVarint64(sync)",
        },
      });
    }

    hi |= (byte & 0x01) << 31;

    return [lo | 0, hi | 0];
  }

  #checkDisposed(): void {
    if(this.#disposed) {
      throw new DisposedException("BinaryReader", {
        sourceLocation: {
          filename: "reader.ts",
          parentPath: "core/protocol/binary/",
          kind: "method",
          objectName: "BinaryReader",
          magicObjectCode: "BinaryReader.#checkDisposed(sync)",
        },
      });
    }
  }
}
