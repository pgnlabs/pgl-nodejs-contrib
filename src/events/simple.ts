// Copyright (c) 2026 PGN Labs. All rights reserved.

// Some snippets of this file are inspired/copied
// from The Microsoft Corporation (licensed under MIT License).
// See the original here: https://github.com/microsoft/vscode/blob/main/src/vs/base/common/event.ts

import { Disposable, DisposableStore, type IDisposable, toDisposable } from "../common/disposable.js";
 

export type EventListener<T, R = void> = (event: T) => R;
export type ErrorHandler = (error: unknown) => void;


export interface Event<T> {
  (listener: EventListener<T>, thisArgs?: unknown, disposables?: IDisposable[] | DisposableStore): IDisposable
}

const defaultErrorHandler: ErrorHandler = error => {
  console.error("[events/simple] Unhandled listener/disposal error");
  console.error(error);
};

function reportError(error: unknown, handler?: ErrorHandler): void {
  try {
    (handler ?? defaultErrorHandler)(error);
  } catch (he) {
    try {
      defaultErrorHandler(he);
      defaultErrorHandler(error);
      
      // eslint-disable-next-line no-empty
    } catch { }
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace Event {
  export const None: Event<never> = Object.freeze(function() {
    return Disposable.None;
  });
}


export type EmitterInitOptions = {
  onWillAddFirstListener?: () => void;
  onDidAddFirstListener?: () => void;

  onDidAddListener?: () => void;
  onDidRemoveLastListener?: () => void;

  onListenerError?: ErrorHandler;
};

interface IListenerEntry<T> {
  readonly callback: EventListener<T>;
  isActive: boolean;
}

interface IPendingDelivery<T> {
  readonly value: T;
  readonly listeners: readonly IListenerEntry<T>[];
}


export class Emitter<T> extends Disposable {
  readonly #listeners = new Set<IListenerEntry<T>>();
  readonly #deliveryQueue: IPendingDelivery<T>[] = [];
  #isDispatching: boolean = false;
  #options: EmitterInitOptions;

  public constructor(init?: EmitterInitOptions) {
    super();
    this.#options = init ?? Object.create(null);
  }

  public readonly event: Event<T> = (listener, thisArgs, disposables) => {
    return this.#subscribe(listener, thisArgs, disposables);
  };

  public get listenerCount(): number {
    return this.#listeners.size;
  }

  public hasListeners(): boolean {
    return this.#listeners.size > 0;
  }

  public fire(value: T): void {
    if(this.isDisposed || this.#listeners.size === 0)
      return;

    this.#deliveryQueue.push({
      value,
      listeners: [ ...this.#listeners ],
    });

    if(this.#isDispatching)
      return;

    this.#isDispatching = true;

    try {
      while(
        this.#deliveryQueue.length > 0 &&
        !this.isDisposed
      ) {
        const delivery = this.#deliveryQueue.shift()!;

        for(const entry of delivery.listeners) {
          if(this.isDisposed)
            break;

          if(!entry.isActive)
            continue;

          try {
            entry.callback(delivery.value);
          } catch (err) {
            reportError(err, this.#options.onListenerError);
          }
        }
      }
    } finally {
      this.#isDispatching = false;

      if(this.isDisposed) {
        this.#deliveryQueue.length = 0;
      }
    }
  }

  public override dispose(): void {
    if(super.isDisposed)
      return;

    super.dispose();
    const hasListeners = this.#listeners.size > 0;

    for(const entry of this.#listeners) {
      entry.isActive = false;
    }

    this.#listeners.clear();
    this.#deliveryQueue.length = 0;

    if(hasListeners) {
      this.#invokeLifecycleHook(this.#options.onDidRemoveLastListener);
    }
  }

  #subscribe(
    listener: EventListener<T>,
    thisArgs?: unknown,
    disposables?: IDisposable[] | DisposableStore // eslint-disable-line comma-dangle
  ): IDisposable {
    if(this.isDisposed)
      return Disposable.None;

    const wasEmpty = this.#listeners.size === 0;

    if(wasEmpty) {
      this.#invokeLifecycleHook(this.#options.onWillAddFirstListener);

      if(this.isDisposed)
        return Disposable.None;
    }

    const callback = thisArgs === null || typeof thisArgs === "undefined"
      ? listener
      : listener.bind(thisArgs);

    const entry: IListenerEntry<T> = { callback, isActive: true };
    this.#listeners.add(entry);

    if(wasEmpty) {
      this.#invokeLifecycleHook(this.#options.onDidAddFirstListener);
    }

    this.#invokeLifecycleHook(this.#options.onDidAddListener);
    const sub = toDisposable(() => this.#unsubscribe(entry));

    if(Array.isArray(disposables)) {
      disposables.push(sub);
    } else if(disposables instanceof DisposableStore) {
      disposables.add(sub);
    }

    return sub;
  }

  #unsubscribe(entry: IListenerEntry<T>): void {
    if(!entry.isActive)
      return;

    entry.isActive = false;
    this.#listeners.delete(entry);

    if(this.#listeners.size === 0) {
      this.#invokeLifecycleHook(this.#options.onDidRemoveLastListener);
    }
  }

  #invokeLifecycleHook(hook: (() => void) | undefined): void {
    if(!hook)
      return;

    try {
      hook();
    } catch (err) {
      reportError(err, this.#options.onListenerError);
    }
  }
}
