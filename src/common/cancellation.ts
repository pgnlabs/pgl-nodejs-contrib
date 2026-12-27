// Copyright (c) 2026 PGN Labs. All rights reserved.

// Some snippets of this file are inspired/copied
// from The Microsoft Corporation (licensed under MIT License).
// See the original here: https://github.com/microsoft/vscode/blob/main/src/vs/base/common/cancellation.ts

import { DisposableStore, type IDisposable, toDisposable } from "./disposable.js";
import { Emitter, Event } from "../events/simple.js";
import { Exception } from "../errors/exception.js";


export interface ICancellationToken {

  /** A flag sinalling if cancellation has been requested. */
  readonly isCancellationRequested: boolean;

  /**
	 * An event which fires when cancellation is requested. This event
	 * only ever fires `once` as cancellation can only happen once. Listeners
	 * that are registered after cancellation will be called (next event loop run),
	 * but also only once.
	 *
	 * @event
	 */
  readonly onCancellationRequested: (
    listener: (e: void) => unknown,
    thisArgs?: unknown,
    disposables?: IDisposable[]
  ) => IDisposable;
}

const shortcutEvent: Event<void> = Object.freeze(function(callback, context) {
  const handle = setTimeout(callback.bind(context), 0);
  return { dispose() { clearTimeout(handle); } };
});


// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace CancellationToken {
  export function isCancellationToken(thing: unknown): thing is ICancellationToken {
    if(
      thing === CancellationToken.None ||
      thing === CancellationToken.Cancelled
    ) return true;

    if(thing instanceof MutableToken)
      return true;

    if(!thing || typeof thing !== "object")
      return false;

    return typeof (thing as ICancellationToken).isCancellationRequested === "boolean" &&
    typeof (thing as ICancellationToken).onCancellationRequested === "function";
  }

  export const None = Object.freeze<ICancellationToken>({
    isCancellationRequested: false,
    onCancellationRequested: Event.None,
  });

  export const Cancelled = Object.freeze<ICancellationToken>({
    isCancellationRequested: true,
    onCancellationRequested: shortcutEvent,
  });

  export function throwIfCancelled(token: ICancellationToken): void {
    if(token.isCancellationRequested) {
      throw new Exception("Operation was cancelled by token.", {
        code: "ER_CANCELLED",
        group: "RUNTIME",
      });
    }
  }

  /**
	 * Cancels when any input is cancelled; the lifetime owns the forwarding subscriptions.
	 * A single distinct active input is returned directly and still reflects cancellation after lifetime disposal.
	 */
  export function any(
    tokens: readonly ICancellationToken[],
    lifecycle: DisposableStore // eslint-disable-line comma-dangle
  ): ICancellationToken {
    if(tokens.some(it => it.isCancellationRequested))
      return CancellationToken.Cancelled;

    const active = Array.from(new Set(
      tokens.filter(it => it !== CancellationToken.None) // eslint-disable-line comma-dangle
    ));

    if(active.length < 2)
      return active[0] ?? CancellationToken.None;

    const source = new CancellationTokenSource();

    lifecycle.add(toDisposable(() => {
      if(!source.token.isCancellationRequested) {
        source.dispose();
      }
    }));

    const listeners = lifecycle.add(new DisposableStore());

    for(const token of active) {
      listeners.add(token.onCancellationRequested(() => {
        listeners.dispose();
        source.cancel();
      }));
    }

    return source.token;
  }

  /**
	 * Creates a CancellationToken that is tied to the lifetime of the provided AbortSignal.
	 */
	export function fromAbortSignal(signal: AbortSignal, lifetime: DisposableStore): ICancellationToken {
	  if(signal.aborted)
	    return CancellationToken.Cancelled;

	  const token = lifetime.add(new MutableToken());
	  const onAbort = () => token.cancel();

	  signal.addEventListener("abort", onAbort, { once: true });
	  lifetime.add(toDisposable(() => signal.removeEventListener("abort", onAbort)));
	  return token;
	}

	/** Creates an AbortSignal that aborts with CancellationError when the token is cancelled. */
	export function toAbortSignal(token: ICancellationToken, lifetime: DisposableStore): AbortSignal {
	  if(token === CancellationToken.None)
	    return new AbortController().signal;

	  if(token.isCancellationRequested) 
	    return AbortSignal.abort(
	      new Exception("Operation was cancelled by token.", {
	        code: "ER_CANCELLED",
	        group: "RUNTIME",
	      }) // eslint-disable-line comma-dangle
	    );
	  
	  const controller = new AbortController();
	  lifetime.add(token.onCancellationRequested(() => controller.abort(new Exception("Operation was cancelled by token."))));
	  return controller.signal;
	};
}


class MutableToken implements ICancellationToken, IDisposable {
  #isCancelled: boolean = false;
  #emitter: Emitter<void> | null = null;

  public get isCancellationRequested() {
    return this.#isCancelled;
  }

  public get onCancellationRequested() {
    if(this.#isCancelled)
      return shortcutEvent;

    if(!this.#emitter) {
      this.#emitter = new Emitter();
    }

    return this.#emitter.event;
  }

  public cancel(): void {
    if(!this.#isCancelled) {
      this.#isCancelled = true;

      if(this.#emitter != null) {
        this.#emitter.fire(void 0);
        this.dispose();
      }
    }
  }

  public dispose(): void {
    if(this.#emitter != null) {
      this.#emitter.dispose();
      this.#emitter = null;
    }
  }
}


export class CancellationTokenSource implements IDisposable {
  #token?: ICancellationToken;
  #parentListener?: IDisposable;

  public constructor(parent?: ICancellationToken) {
    if(parent) {
      this.#parentListener = parent.onCancellationRequested(this.cancel, this);
    }
  }

  public get token(): ICancellationToken {
    if( ! this.#token ) {
      this.#token = new MutableToken();
    }

    return this.#token;
  }

  public cancel(): void {
    if( ! this.#token ) {
      this.#token = CancellationToken.Cancelled;
    } else if(this.#token instanceof MutableToken) {
      this.#token.cancel();
    }
  }

  public dispose(cancel: boolean = true): void {
    if(cancel) {
      this.cancel();
    }

    this.#parentListener?.dispose();

    if( ! this.#token ) {
      this.#token = CancellationToken.None;
    } else if(this.#token instanceof MutableToken) {
      this.#token.dispose();
    }
  }
}


/**
 * A pool that aggregates multiple cancellation tokens. The pool's own token
 * (accessible via `pool.token`) is cancelled only after every token added
 * to the pool has been cancelled. Adding tokens after the pool token has
 * been cancelled has no effect.
 */
export class CancellationTokenPool implements IDisposable {
  readonly #source = new CancellationTokenSource();
  readonly #listeners = new DisposableStore();

  #total: number = 0;
  #cancelled: number = 0;
  #isDone: boolean = false;

  public get token(): ICancellationToken {
    return this.#source.token;
  }

  public add(token: ICancellationToken): void {
    if(this.#isDone)
      return;

    this.#total++;

    if(token.isCancellationRequested) {
      this.#cancelled++;
      this.#check();

      return;
    }

    const d = token.onCancellationRequested(() => {
      d.dispose();

      this.#cancelled++;
      this.#check();
    });

    this.#listeners.add(d);
  }

  public dispose(cancel?: boolean): void {
    this.#listeners.dispose();
    this.#source.dispose(cancel);
  }

  #check(): void {
    if(!this.#isDone && this.#total > 0 && this.#total === this.#cancelled) {
      this.#isDone = true;
      this.#listeners.dispose();
      this.#source.cancel();
    }
  }
}


export function cancelOnDispose(store: DisposableStore): ICancellationToken {
  const source = new CancellationTokenSource();
  store.add({ dispose() { source.cancel(); } });
  return source.token;
}

/** Creates an AbortSignal that aborts with CancellationError when the store is disposed. */
export function abortOnDispose(store: DisposableStore): AbortSignal {
  const controller = new AbortController();

  store.add({
    dispose() {
      controller.abort(
        new Exception("Operation was cancelled by token.", {
	        code: "ER_CANCELLED",
	        group: "RUNTIME",
	      }) // eslint-disable-line comma-dangle
      );
    },
  });
    
  return controller.signal;
}
