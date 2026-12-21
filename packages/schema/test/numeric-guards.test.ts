import { describe, expect, test } from "bun:test"
import { Schema } from "effect"
import { TokenUsage } from "../src/token-usage.js"
import { Form } from "../src/form.js"

const decodeTokens = Schema.decodeUnknownSync(TokenUsage.Info)
const decodeIntegerField = Schema.decodeUnknownSync(Form.IntegerField)

describe("TokenUsage.Info", () => {
  test("accepts ordinary counts", () => {
    expect(decodeTokens({ input: 10, output: 5, reasoning: 0, cache: { read: 3, write: 1 } }).input).toBe(10)
  })

  test("rejects negative counts", () => {
    expect(() => decodeTokens({ input: -1, output: 0, reasoning: 0, cache: { read: 0, write: 0 } })).toThrow()
    expect(() => decodeTokens({ input: 0, output: 0, reasoning: 0, cache: { read: 0, write: -2 } })).toThrow()
  })

  test("rejects fractional counts", () => {
    expect(() => decodeTokens({ input: 1.5, output: 0, reasoning: 0, cache: { read: 0, write: 0 } })).toThrow()
  })
})

describe("Form.IntegerField", () => {
  const base = { key: "count", type: "integer" as const }

  test("accepts integer bounds and default", () => {
    expect(decodeIntegerField({ ...base, minimum: -5, maximum: 10, default: 3 }).default).toBe(3)
  })

  test("rejects fractional bounds and default", () => {
    expect(() => decodeIntegerField({ ...base, minimum: 0.5 })).toThrow()
    expect(() => decodeIntegerField({ ...base, maximum: 9.9 })).toThrow()
    expect(() => decodeIntegerField({ ...base, default: 1.25 })).toThrow()
  })
})
