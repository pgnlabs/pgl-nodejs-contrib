// Copyright (c) 2026 PGN Labs. All rights reserved.

import { Exception } from "../errors/exception.js";
import { fmtObj } from "../common/util.js";
import { randomUUIDv7 } from "node:crypto";


export abstract class Entity<T> {
  public static _readDate(d: Date | string): Date;
  public static _readDate(d: Date | string | null): Date | null;
  public static _readDate(d: Date | string | null): Date | null {
    if(d == null)
      return null;

    if(d instanceof Date)
      return d;

    const date = new Date(d);

    if(Number.isNaN(date.getTime())) {
      throw new Exception(`Invalid date serialization ${fmtObj("d", d)}`, {
        code: "ER_INVALID_VALUE",
        group: "RUNTIME",
        sourceLocation: {
          filename: "entity.ts",
          parentPath: "domain/",
          kind: "method",
          objectName: "Entity",
          magicObjectCode: "Entity._readDate(sync)",
        },
      });
    }

    return date;
  }

  private readonly _id: string;

  protected constructor(
    protected readonly _props: T,
    _id?: string | null // eslint-disable-line comma-dangle
  ) {
    this._id = _id?.trim() ?? randomUUIDv7().replace(/-/g, "");
  }

  public get id(): string {
    return this._id;
  }

  public equals(other: unknown): other is Entity<T> {
    if(!(other instanceof Entity))
      return false;

    if(this === other)
      return true;

    return other._id === this._id;
  }
}

