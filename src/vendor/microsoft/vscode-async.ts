/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See the License file and original code at link bellow.
 *  https://github.com/microsoft/vscode/blob/5752945b2d8eb4caadb1b01aa3dfd02858643701/src/vs/base/common/async.ts
 *--------------------------------------------------------------------------------------------*/

import { Exception } from "../../errors/exception.js";
import { Lazy } from "./vscode-lazy.js";


export function raceTimeout<T>(promise: Promise<T>, timeout: number, onTimeout?: () => void): Promise<T | undefined> {
  let promiseResolve: ((value: T | undefined) => void) | undefined = undefined;

  const timer = setTimeout(() => {
    promiseResolve?.(undefined);
    onTimeout?.();
  }, timeout);

  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise<T | undefined>(resolve => promiseResolve = resolve),
  ]);
}


export type ValueCallback<T = unknown> = (value: T | Promise<T>) => void;

const enum DeferredOutcome {
	Resolved,
	Rejected
}

/**
 * Creates a promise whose resolution or rejection can be controlled imperatively.
 */
export class DeferredPromise<T> {

  public static fromPromise<T>(promise: Promise<T>): DeferredPromise<T> {
    const deferred = new DeferredPromise<T>();
    deferred.settleWith(promise);
    return deferred;
  }

  private completeCallback!: ValueCallback<T>;
  private errorCallback!: (err: unknown) => void;
  private outcome?: { outcome: DeferredOutcome.Rejected; value: unknown } | { outcome: DeferredOutcome.Resolved; value: T };

  public get isRejected() {
    return this.outcome?.outcome === DeferredOutcome.Rejected;
  }

  public get isResolved() {
    return this.outcome?.outcome === DeferredOutcome.Resolved;
  }

  public get isSettled() {
    return !!this.outcome;
  }

  public get value() {
    return this.outcome?.outcome === DeferredOutcome.Resolved ? this.outcome?.value : undefined;
  }

  public readonly p: Promise<T>;

  constructor() {
    this.p = new Promise<T>((c, e) => {
      this.completeCallback = c;
      this.errorCallback = e;
    });
  }

  public complete(value: T) {
    if (this.isSettled) {
      return Promise.resolve();
    }

    return new Promise<void>(resolve => {
      this.completeCallback(value);
      this.outcome = { outcome: DeferredOutcome.Resolved, value };
      resolve();
    });
  }

  public error(err: unknown) {
    if (this.isSettled) {
      return Promise.resolve();
    }

    return new Promise<void>(resolve => {
      this.errorCallback(err);
      this.outcome = { outcome: DeferredOutcome.Rejected, value: err };
      resolve();
    });
  }

  public settleWith(promise: Promise<T>): Promise<void> {
    return promise.then(
      value => this.complete(value),
      error => this.error(error),
    );
  }

  public cancel() {
    return this.error(new Exception(undefined, { code: "ER_CANCELLED" }));
  }
}


// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace Promises {

	/**
	 * A drop-in replacement for `Promise.all` with the only difference
	 * that the method awaits every promise to either fulfill or reject.
	 *
	 * Similar to `Promise.all`, only the first error will be returned
	 * if any.
	 */
	export async function settled<T>(promises: Promise<T>[]): Promise<T[]> {
	  let firstError: Error | undefined = undefined;

	  const result = await Promise.all(promises.map(promise => promise.then(value => value, error => {
	    if (!firstError) {
	      firstError = error;
	    }

	    return undefined; // do not rethrow so that other promises can settle
	  })));

	  if (typeof firstError !== "undefined") {
	    throw firstError;
	  }

	  return result as unknown as T[]; // cast is needed and protected by the `throw` above
	}

	/**
	 * A helper to create a new `Promise<T>` with a body that is a promise
	 * itself. By default, an error that raises from the async body will
	 * end up as a unhandled rejection, so this utility properly awaits the
	 * body and rejects the promise as a normal promise does without async
	 * body.
	 *
	 * This method should only be used in rare cases where otherwise `async`
	 * cannot be used (e.g. when callbacks are involved that require this).
	 */
	export function withAsyncBody<T, E = Error>(bodyFn: (resolve: (value: T) => unknown, reject: (error: E) => unknown) => Promise<unknown>): Promise<T> {
	  // eslint-disable-next-line no-async-promise-executor
	  return new Promise<T>(async (resolve, reject) => {
	    try {
	      await bodyFn(resolve, reject);
	    } catch (error) {
	      reject(error);
	    }
	  });
	}
}

export class StatefulPromise<T> {
  #value: T | undefined = undefined;
  get value(): T | undefined { return this.#value; }

  #error: unknown = undefined;
  get error(): unknown { return this.#error; }

  #isResolved = false;
  get isResolved() { return this.#isResolved; }

  #promise: Promise<T>;

  public constructor(promise: Promise<T>) {
    this.#promise = promise.then(
      value => {
        this.#value = value;
        this.#isResolved = true;
        return value;
      },
      error => {
        this.#error = error;
        this.#isResolved = true;
        throw error;
      },
    );
  }

  public get promise(): Promise<T> {
    return this.#promise;
  }

  /**
	 * Returns the resolved value.
	 * Throws if the promise is not resolved yet.
	 */
  public requireValue(): T {
    if (!this.#isResolved) {
      throw new Exception("Promise is not resolved yet");
    }
    if (this.#error) {
      throw this.#error;
    }
    return this.#value!;
  }
}

export class LazyStatefulPromise<T> {
  #promise = new Lazy(() => new StatefulPromise(this._compute()));

  public constructor(
		private readonly _compute: () => Promise<T>,
  ) { }

  /**
	 * Returns the resolved value.
	 * Throws if the promise is not resolved yet.
	 */
  public requireValue(): T {
    return this.#promise.value.requireValue();
  }

  /**
	 * Returns the promise (and triggers a computation of the promise if not yet done so).
	 */
  public getPromise(): Promise<T> {
    return this.#promise.value.promise;
  }

  /**
	 * Reads the current value without triggering a computation of the promise.
	 */
  public get currentValue(): T | undefined {
    return this.#promise.rawValue?.value;
  }
}
