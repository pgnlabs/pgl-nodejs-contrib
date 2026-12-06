// Copyright (c) 2026 PGN Labs. All rights reserved.

import { Assert } from "../../assertion.js";
import { type BinaryLike } from "node:crypto";
import { BinaryTextWire } from "./wire.js";
import { Exception } from "../../errors/exception.js";
import { type IDisposable } from "../../disposable.js";
import { protoInt64 } from "../../vendor/protobuf/proto-int64.js";


export interface IWriter {
  write(data: BinaryLike): void;
}


export type BinaryWriterInitOptions = {
  maxLength?: number;
};

export class BinaryWriter implements IWriter, IDisposable {
  #byteLength: number;
  #disposed: boolean;

  #chunks: Buffer[];
  #buf: number[];
  #stack: { chunks: Buffer[]; buf: number[]; byteLength: number }[];

  readonly #maxLength: number | null;

  public constructor(init?: BinaryWriterInitOptions) {
    this.#byteLength = 0;
    this.#disposed = false;

    this.#chunks = [];
    this.#buf = [];
    this.#stack = [];

    if(init?.maxLength != undefined) {
      Assert.unsigned(init.maxLength, 32, true);
      this.#maxLength = init.maxLength;
    } else {
      this.#maxLength = null;
    }
  }

  public get byteLength(): number {
    return this.#byteLength;
  }

  public get writable(): boolean {
    return !this.#disposed;
  }

  public write(data: BinaryLike): this {
    return this.raw( BinaryTextWire.asBuffer(data) );
  }

  public raw(data: Uint8Array): this {
    if(this.#disposed)
      return this;

    this.#ensureBounds(this.#buf.length + data.length);
    this.#flushBuf();

    this.#chunks.push( BinaryTextWire.asBuffer(data) );
    this.#byteLength += data.length;

    return this;
  }

  public fork(): this {
    this.#checkDisposed();

    this.#stack.push({
      chunks: this.#chunks,
      buf: this.#buf,
      byteLength: this.#byteLength,
    });

    this.#chunks = [];
    this.#buf = [];

    return this;
  }

  public join(): this {
    this.#checkDisposed();

    const chunk = this.finish();
    const prev = this.#stack.pop();

    if(!prev) {
      throw new Exception("Invalid state: fork stack empty", {
        code: "ER_INVALID_STATE",
        group: "RUNTIME",
        sourceLocation: {
          filename: "writer.ts",
          parentPath: "core/protocol/binary/",
          kind: "method",
          objectName: "BinaryWriter",
          magicObjectCode: "BinaryWriter.join(sync)",
        },
      });
    }

    this.#chunks = prev.chunks;
    this.#buf = prev.buf;
    this.#byteLength = prev.byteLength;

    return this.raw(chunk);
  }

  public finish(): Buffer {
    this.#checkDisposed();
    this.#flushBuf();

    const res = Buffer.concat(this.#chunks);

    this.#chunks = [];
    this.#byteLength = 0;

    return res;
  }

  public peek(): Buffer {
    this.#checkDisposed();
    this.#flushBuf();

    return Buffer.concat(this.#chunks);
  }

  public uint8(value: number): this {
    this.#checkDisposed();
    Assert.unsigned(value, 8);

    this.#ensureBounds(1);
    this.#buf.push(value);

    return this;
  }

  public uint32(value: number): this {
    this.#checkDisposed();
    Assert.unsigned(value, 32);

    const slices: number[] = [];

    while(value > 0x7F) {
      slices.push((value & 0x7F) | 0x80);
      value = value >>> 7;
    }

    slices.push(value);

    this.#ensureBounds(slices.length);
    this.#buf.push(...slices);

    return this;
  }

  public uint64(value: string | number | bigint): this {
    this.#checkDisposed();

    let v = BigInt(value);
    Assert.unsigned(v, 64);

    const slices: number[] = [];

    while(v >= 0x80n) {
      slices.push(Number(v & 0x7Fn) | 0x80);
      v = v >> 7n;
    }

    slices.push(Number(v));

    this.#ensureBounds(slices.length);
    this.#buf.push(...slices);

    return this;
  }

  public protoUint64(value: string | number | bigint): this {
    this.#checkDisposed();

    const { lo, hi } = protoInt64.uEnc(value);
    return this.#writeVarint64(lo, hi);
  }

  public bool(value: boolean): this {
    this.#checkDisposed();

    this.#ensureBounds(1);
    this.#buf.push(value ? 1 : 0);

    return this;
  }

  public bytes(data: Uint8Array): this {
    this.uint32(data.length);
    return this.raw(data);
  }

  public string(data: string): this {
    const buf = Buffer.from(data, "utf8");

    this.uint32(buf.length);
    return this.raw(buf);
  }

  public dispose(): void {
    if( ! this.#disposed ) {
      this.#disposed = true;

      this.#buf = [];
      this.#stack = [];
      this.#chunks = [];

      this.#byteLength = 0;
    }
  }

  public reset(): this {
    if( ! this.#disposed ) {
      this.#buf = [];
      this.#stack = [];
      this.#chunks = [];

      this.#byteLength = 0;
    }

    return this;
  }

  #flushBuf(): void {
    this.#checkDisposed();

    if(this.#buf.length > 0) {
      const buf = Buffer.from(this.#buf);
      this.#ensureBounds(buf.length);

      this.#chunks.push(buf);
      this.#byteLength += buf.length;

      this.#buf = [];
    }
  }

  #writeVarint64(lo: number, hi: number): this {
    this.#checkDisposed();

    const slices: number[] = [];

    for(let i = 0; i < 28; i += 7) {
      const bits = lo >>> i;
      const hasNext = !((bits >>> 7) === 0 && hi === 0);

      slices.push((hasNext ? bits | 0x80 : bits) & 0xFF);

      if(!hasNext) {
        this.#ensureBounds(slices.length);
        this.#buf.push(...slices);

        return this;
      }
    }

    const bits = ((lo >>> 28) & 0x0F) | ((hi & 0x07) << 4);
    const hasNext = (hi >>> 3) !== 0;

    slices.push((hasNext ? bits | 0x80 : bits) & 0xFF);

    if(!hasNext) {
      this.#ensureBounds(slices.length);
      this.#buf.push(...slices);

      return this;
    }

    for(let i = 3; i < 31; i += 7) {
      const bits = hi >>> i;
      const hasNext = (bits >>> 7) !== 0;

      slices.push((hasNext ? bits | 0x80 : bits) & 0xFF);

      if(!hasNext) {
        this.#ensureBounds(slices.length);
        this.#buf.push(...slices);

        return this;
      }
    }

    slices.push((hi >>> 31) & 0x01);

    this.#ensureBounds(slices.length);
    this.#buf.push(...slices);

    return this;
  }

  #ensureBounds(requiredLen: number): void {
    if(this.#maxLength == null)
      return;

    if(this.#byteLength + requiredLen > this.#maxLength) {
      throw new Exception(`Cannot write chunk (${this.#byteLength + requiredLen} bytes): attempt to access memory outside buffer bounds`, {
        code: "ER_OUT_OF_BOUNDS",
        group: "RUNTIME",
        sourceLocation: {
          filename: "writer.ts",
          parentPath: "core/protocol/binary/",
          kind: "method",
          objectName: "BinaryWriter",
          magicObjectCode: "BinaryWriter.#ensureBounds(sync)",
        },
      });
    }
  }

  #checkDisposed(): void {
    if(this.#disposed) {
      throw new Exception("Current instance has already been disposed", {
        code: "ER_INVALID_STATE",
        group: "RUNTIME",
        sourceLocation: {
          filename: "writer.ts",
          parentPath: "core/protocol/binary/",
          kind: "method",
          objectName: "BinaryWriter",
          magicObjectCode: "BinaryWriter.#checkDisposed(sync)",
        },
      });
    }
  }
}
