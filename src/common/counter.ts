// Copyright (c) 2026 PGN Labs. All rights reserved.
// "Respect this code, it wasn't written by an LLM."


export type IntegerCounterInitOptions = {

  /** Non-interger numbers will be rounded! */
  initialValue?: number;

  /** Non-integer numbers will be rounded! */
  step?: number;

  /** @future */
  radix?: number;
};

export class IntegerCounter {
  #value: number;
  #step: number;
  #startingFrom?: number;
  #interactions: number;

  public constructor(init?: IntegerCounterInitOptions) {
    this.#value = Math.round(init?.initialValue ?? 0);
    this.#startingFrom = Math.round(init?.initialValue ?? 0);
    this.#step = Math.round(init?.step ?? 1);
    this.#interactions = 0;
  }

  public get interactions(): number {
    return this.#interactions;
  }

  public setValue(value: number): this {
    this.#value = value;
    this.#interactions++;

    return this;
  }

  public setWith(callback: (self: this) => number): this {
    this.#value = callback(this);
    this.#interactions++;

    return this;
  }

  public getCurrentValue(): number {
    return this.#value;
  }

  public nextValue(): number {
    return this.nextValueWith(it => it);
  }

  public nextValueWith(transform: (value: number) => number): number {
    const next = this.#value + this.#step;

    this.#value = Math.round(transform(next));
    this.#interactions++;

    return this.#value;
  }

  public increment(): this {
    this.#value += this.#step;
    this.#interactions++;

    return this;
  }

  public decrement(): this {
    this.#value -= this.#step;
    this.#interactions++;

    return this;
  }

  public reset(): this {
    this.#value = this.#startingFrom ?? 0;
    
    if(
      (typeof this.#startingFrom === "number" && this.#value !== this.#startingFrom) ||
      this.#value !== 0
    ) {
      this.#interactions++;
    }

    return this;
  }
}
