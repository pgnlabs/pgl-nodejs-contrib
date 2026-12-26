// Copyright (c) 2026 PGN Labs. All rights reserved.

// Some snippets of this file are inspired/copied
// from The Microsoft Corporation (licensed under MIT License).
// See the original here: https://github.com/microsoft/vscode/blob/main/src/vs/base/common/lifecycle.ts

import { DisposedException } from "../errors/disposed.exception.js";
import { Exception } from "../errors/exception.js";


export interface IDisposable {
  dispose(): void;
}

export function toDisposable(dispose: () => void): IDisposable {
  return Object.freeze({ dispose });
}


export class DisposableStore implements IDisposable {
  static DISABLE_DISPOSED_WARNING: boolean = false;

  #toDispose: Set<IDisposable>;
  #disposed: boolean;

  public constructor() {
    this.#toDispose = new Set();
    this.#disposed = false;
  }

  public get isDisposed(): boolean {
    return this.#disposed;
  }

  public add<T extends IDisposable>(o: T): T {
    if(!o || o === Disposable.None)
      return o;

    if((o as unknown as DisposableStore) === this) {
      throw new Exception("Cannot register a disposable on itself!");
    }

    if(this.#disposed) {
      if(!DisposableStore.DISABLE_DISPOSED_WARNING) {
        console.warn(new Error("Trying to add a disposable to a DisposableStore that has already been disposed of. The added object will be leaked!").stack);
      }
    } else {
      this.#toDispose.add(o);
    }

    return o;
  }

  public delete<T extends IDisposable>(o: T): void {
    if(!o)
      return;

    if((o as unknown as DisposableStore) === this) {
      throw new Exception("Cannot dispose a disposable on itself!");
    }

    this.#toDispose.delete(o);
    o.dispose();
  }

  public deleteAndLeak<T extends IDisposable>(o: T): void {
    if(!o)
      return;

    this.#toDispose.delete(o);
  }

  public clear(): void {
    if(this.#toDispose.size === 0)
      return;

    try {
      const stack = [ ...this.#toDispose ];
      const errors: unknown[] = [];

      for(let i = stack.length - 1; i >= 0; --i) {
        try {
          stack[i].dispose();
        } catch (er) {
          errors.push(er);
        }
      }

      if(errors.length === 0)
        return;

      if(errors.length === 1)
        throw errors[0];

      throw new AggregateError(errors, "Some errors happended while strore disposal");
    } finally {
      this.#toDispose.clear();
    }
  }

  public dispose(): void {
    if( ! this.#disposed ) {
      this.#disposed = true;
      this.clear();
    }
  }

  public ensureNotDisposed(): void {
    if( this.#disposed )
      throw new DisposedException(this.constructor.name || "DisposedStore");
  }
}

export abstract class Disposable implements IDisposable {
  static readonly None: IDisposable = Object.freeze<IDisposable>({ dispose() {} });

  #store: DisposableStore = new DisposableStore();

  public get isDisposed(): boolean {
    return this.#store.isDisposed;
  }

  public ensureNotDisposed(): void {
    if(this.#store.isDisposed) {
      throw new DisposedException(this.constructor.name || "Disposable");
    }
  }

  public dispose(): void {
    this.#store.dispose();
  }

  protected _register<T extends IDisposable>(o: T): T {
    if((o as unknown as Disposable) === this) {
      throw new Exception("Cannot register a disposable on itself!");
    }

    return this.#store.add(o);
  }
}
