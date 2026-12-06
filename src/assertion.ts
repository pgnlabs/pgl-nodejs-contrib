// Copyright (c) 2026 PGN Labs. All rights reserved.

type IntBits = 8 | 16 | 32 | 64;


export class Assert {
  static #SIGNED_LIMITS = {
    8: { min: -(2 ** 7), max: 2 ** 7 - 1 },
    16: { min: -(2 ** 15), max: 2 ** 15 - 1 },
    32: { min: -(2 ** 31), max: 2 ** 31 - 1 },
    64: { min: -(1n ** 63n), max: (1n << 63n) - 1n },
  } as const;

  static #UNSIGNED_LIMITS = {
    8: { min: 0, max: 2 ** 8 - 1 },
    16: { min: 0, max: 2 ** 16 - 1 },
    32: { min: 0, max: 2 ** 32 - 1 },
    64: { min: 0n, max: (1n << 64n) - 1n },
  } as const;

  public static integer(value: unknown, name: string = "Value"): asserts value is number {
    if(
      typeof value !== "number" ||
      !Number.isInteger(value) ||
      !Number.isFinite(value) ||
      Number.isNaN(value)
    ) {
      throw new TypeError(`${name} must be an integer`);
    }
  }

  public static bigInt(value: unknown, name: string = "Value"): asserts value is bigint {
    if(typeof value !== "bigint") {
      throw new TypeError(`${name} must be an integer`);
    }
  }

  public static signed<T extends IntBits>(
    value: unknown,
    bits: T,
    inclusive: boolean = false,
    name: string = "Value" // eslint-disable-line comma-dangle
  ): asserts value is (T extends 64 ? bigint : number) {
    if(bits === 64) {
      Assert.bigInt(value, name);

      const { min, max } = Assert.#SIGNED_LIMITS[64];

      if(inclusive) {
        if(value < min || value > max) {
          throw new RangeError(`${name} must fit in int64`);
        }
      } else {
        if(value <= min || value >= max) {
          throw new RangeError(`${name} must fit in int64`);
        }
      }
    } else {
      Assert.integer(value, name);

      const { min, max } = Assert.#SIGNED_LIMITS[bits];

      if(inclusive) {
        if(value < min || value > max) {
          throw new RangeError(`${name} must fit in int${bits}`);
        }
      } else {
        if(value <= min || value >= max) {
          throw new RangeError(`${name} must fit in int${bits}`);
        }
      }
    }
  }

  public static unsigned<T extends IntBits>(
    value: unknown,
    bits: T,
    inclusive: boolean = false,
    name: string = "Value" // eslint-disable-line comma-dangle
  ): asserts value is (T extends 64 ? bigint : number) {
    if(bits === 64) {
      Assert.bigInt(value, name);

      const { min, max } = Assert.#UNSIGNED_LIMITS[64];

      if(inclusive) {
        if(value < min || value > max) {
          throw new RangeError(`${name} must fit in uint64`);
        }
      } else {
        if(value <= min || value >= max) {
          throw new RangeError(`${name} must fit in uint64`);
        }
      }
    } else {
      Assert.integer(value, name);

      const { min, max } = Assert.#UNSIGNED_LIMITS[bits];

      if(inclusive) {
        if(value < min || value > max) {
          throw new RangeError(`${name} must fit in uint${bits}`);
        }
      } else {
        if(value <= min || value >= max) {
          throw new RangeError(`${name} must fit in uint${bits}`);
        }
      }
    }
  }

  readonly #conditionIsTrue: boolean;

  private constructor( condition: boolean ) {
    if(typeof condition !== "boolean") {
      condition = !!condition;
    }

    this.#conditionIsTrue = condition;
  }

  public isTrue(): boolean {
    return this.#conditionIsTrue;
  }

  public isFalse(): boolean {
    return !this.#conditionIsTrue;
  }

  public not(): boolean {
    return !this.#conditionIsTrue;
  }

  public and(other: Assert): boolean {
    return this.#conditionIsTrue && other.#conditionIsTrue;
  }

  public or(other: Assert): boolean {
    return this.#conditionIsTrue || other.#conditionIsTrue;
  }
}
