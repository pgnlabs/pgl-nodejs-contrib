/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See the License file and original code at link bellow.
 *  https://github.com/microsoft/vscode/blob/5752945b2d8eb4caadb1b01aa3dfd02858643701/src/vs/workbench/services/extensions/common/lazyPromise.ts
 *--------------------------------------------------------------------------------------------*/
//  Modified in 2026 by PGN Labs.


type SuccessCallback<T, R = void> = (value: T) => R;
type ErrorCallback<E = Error, R = void> = (err?: E) => R;

export class LazyPromise<T> {
  #actual: Promise<T> | null;
  #actualOk: SuccessCallback<T> | null;
  #actualErr: ErrorCallback | null;

  #hasValue: boolean;
  #value: T | null;

  #hasError: boolean;
  #error: Error | null;

  public constructor() {
    this.#actual = null;
    this.#actualOk = null;
    this.#actualErr = null;

    this.#hasValue = false;
    this.#value = null;

    this.#hasError = false;
    this.#error = null;
  }

  public get [Symbol.toStringTag](): string {
    return this.toString();
  }

  public resolve(value: T): void {
    if(this.#hasValue || this.#hasError)
      return;

    this.#hasValue = true;
    this.#value = value;

    if(this.#actual) {
      this.#actualOk!(value);
    }
  }

  public reject(err: Error): void {
    if(this.#hasValue || this.#hasError)
      return;

    this.#hasError = true;
    this.#error = err;

    if(this.#actual) {
      this.#actualErr!(err);
    } else {
      // onUnexpectedError(err)
      throw err;
    }
  }

  public then<R = void>(success: SuccessCallback<T, R>, error?: ErrorCallback): Promise<R> {
    return this.#ensureActual().then(success, error) as Promise<R>;
  }

  public catch<R = void, E extends Error = Error>(error: ErrorCallback<E, R>): Promise<R> {
    return this.#ensureActual().then(void 0, error);
  }

  public finally(callback: () => void): Promise<T> {
    return this.#ensureActual().finally(callback);
  }

  #ensureActual(): Promise<T> {
    if(!this.#actual) {
      this.#actual = new Promise<T>((r, e) => {
        this.#actualOk = r;
        this.#actualErr = e;

        if(this.#hasValue) {
          this.#actualOk(this.#value!);
        }

        if(this.#hasError) {
          this.#actualErr(this.#error!);
        }
      });
    }

    return this.#actual;
  }
}
