/** Narrow declarations for the two dependency-free Node test APIs used by Orbit.
 * Runtime implementations are provided by Node, not by these declarations.
 * Intentionally not a replacement for the complete @types/node package.
 */
declare module 'node:test' {
  export default function test(name: string, fn: () => void | Promise<void>): void;
}
declare module 'node:assert/strict' {
  interface StrictAssertions {
    equal(actual: unknown, expected: unknown, message?: string | Error): void;
    ok(value: unknown, message?: string | Error): asserts value;
  }
  const assert: StrictAssertions;
  export default assert;
}
