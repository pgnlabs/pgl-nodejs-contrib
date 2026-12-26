// Copyright (c) 2026 PGN Labs. All rights reserved.

/* eslint-disable @typescript-eslint/no-namespace */

export type LooseAutocomplete<T extends string | number | symbol> = T | Omit<string, T>;

export type JsonValue = string | number | boolean | null;

export type FunctionType<TArgs extends unknown[] = [], TReturn = void> = (...args: TArgs) => TReturn;

export type Dict<T> = {
  [key: string]: T;
};

export type Mutable<T> = {
  -readonly [K in keyof T]: T[K];
};

export type IterableValues<T extends Iterable<unknown>> = 
  T extends Set<infer V>
  ? V
  : T extends (infer V)[]
    ? V
    : unknown;


export namespace WebApp {
  export interface IRequestContext {
    readonly requestId: string;
  }

  export interface IRequestInet {
    readonly source: {
      readonly ipAddress: string;
      readonly network: string;
    };

    readonly real: {
      readonly ipAddress: string;
      readonly network: string;
    };

    readonly "x-vercel-proxied-for": string | undefined;

    readonly isInTorSubnet: boolean;
    readonly isRequestFromCloudflare: boolean;
  }
}
