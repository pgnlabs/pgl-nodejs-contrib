// Copyright (c) 2026 PGN Labs. All rights reserved.

import type { Dict, JsonValue } from "../types.js";
import { createLocationObj, createLocationPaths } from "../errors/common.js";
import { Entity } from "./entity.js";
import { Exception } from "../errors/exception.js";
import { type IDisposable } from "../disposable.js";


const errorLoc = createLocationPaths("domain/model.ts");


export interface IState {
  disposed: boolean;
  changed: boolean;
}

export type StateSnapshot = Readonly<IState & Dict<JsonValue>>;

type ProtectedStateKey = "changed" | "disposed";
type CacheStrategy = "lru" | "mru" | "eager";

export type ModelInitOptions = {
  updatedAtField?: string | false;
};

export abstract class Model<
  TProps,
  TState extends IState = IState
> extends Entity<TProps> implements IDisposable {
  
  static readonly #PROTECTED_STATE_KEYS: ReadonlySet<ProtectedStateKey> = new Set([
    "changed",
    "disposed",
  ]);

  private _state: IState & Dict<JsonValue>;
  private _eagerCache: Map<string, unknown> | null;

  private readonly _updatedatFieldName: string;
  private readonly _shouldFillUpdatedat: boolean;
  
  protected constructor(
    props: TProps,
    _id?: string | null,
    initialState?: Partial<TState> | null,
    init?: ModelInitOptions // eslint-disable-line comma-dangle
  ) {
    super(props, _id);

    this._state = {
      changed: false,
      disposed: false,
    };

    if(typeof initialState === "object" && !!initialState) {
      for(const [key, value] of Object.entries(initialState)) {
        this._checkStateKey(key);
        this._state[key] = value;
      }
    }

    if(init?.updatedAtField === false) {
      this._shouldFillUpdatedat = false;
      this._updatedatFieldName = "updatedAt";
    } else {
      this._shouldFillUpdatedat = true;
      this._updatedatFieldName = init?.updatedAtField ?? "updatedAt";
    }

    this._eagerCache = null;
  }
  
  public dispose(): void {
    if( ! this._state.disposed ) {
      this._stateWillChange();

      this._state.disposed = true;
      this._eagerCache?.clear();

      this._stateDidChange();
    }
  }

  protected get _currentState(): StateSnapshot {
    return Object.freeze({ ...this._state });
  }

  protected abstract _stateWillChange(): void;
  protected abstract _stateDidChange(): void;

  protected _getCache(strategy: CacheStrategy): Map<string, unknown> {
    this._checkDisposed();

    switch(strategy) {
      case "eager": {
        this._eagerCache ??= new Map();
        return this._eagerCache;
      } break;

      default:
        throw new Exception(`Unknown or implemented cache strategy "${strategy}"`, {
          code: "ER_INVALID_ARGUMENT",
          group: "RUNTIME",
          sourceLocation: {
            ...createLocationObj("method", "Model._getCache(sync)"),
            ...errorLoc,
          },
        });
    }
  }

  protected _documentWasChanged(): void {
    this._checkDisposed();

    this._stateWillChange();

    this._state.changed = true;

    if(this._shouldFillUpdatedat) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      this._props[this._updatedatFieldName as keyof TProps] = new Date() as any;
    }

    this._stateDidChange();
  }

  protected _publishState(
    newState: Partial<
      Omit<IState, ProtectedStateKey> & Dict<JsonValue>
    > // eslint-disable-line comma-dangle
  ) {
    if(this._state.disposed)
      return;

    this._stateWillChange();

    for(const [key, value] of Object.entries(newState)) {
      this._checkStateKey(key);
      this._state[key] = typeof value === "undefined" ? null : value;
    }

    this._stateDidChange();
  }

  protected _checkStateKey(key: string): void {
    if( Model.#PROTECTED_STATE_KEYS.has(key as ProtectedStateKey) ) {
      throw new Exception(`Cannot (set) or (override) protected state key "${key}"`, {
        code: "ER_OP_NOT_ALLOWED",
        group: "RUNTIME",
        sourceLocation: {
          ...createLocationObj("method", "Model._checkStateKey(sync)"),
          ...errorLoc,
        },
      });
    }
  }

  protected _checkDisposed(): void {
    if(this._state.disposed) {
      throw new Exception("Current instance has already been disposed", {
        code: "ER_INVALID_STATE",
        group: "RUNTIME",
        sourceLocation: {
          ...createLocationObj("method", "Model._checkDisposed(sync)"),
          ...errorLoc,
        },
      });
    }
  }
}
