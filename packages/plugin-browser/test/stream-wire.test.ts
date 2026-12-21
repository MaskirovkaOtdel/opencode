import { expect, test } from "bun:test"
import { StreamWire } from "../src/stream-wire.js"

const decoder = new TextDecoder("utf-8", { fatal: true })

test("RESET reason at the byte cap round-trips when it is plain ASCII", () => {
  const frame = StreamWire.decodeFrame(
    StreamWire.encodeFrame({
      type: StreamWire.FrameType.RESET,
      streamID: 1,
      code: StreamWire.ResetCode.INTERNAL_ERROR,
      reason: "x".repeat(400),
    }),
  )
  expect(frame.type).toBe(StreamWire.FrameType.RESET)
  if (frame.type !== StreamWire.FrameType.RESET) return
  expect(frame.reason).toBe("x".repeat(StreamWire.MAX_REASON_BYTES))
})

test("RESET reason truncation stops on a code point boundary for multi-byte text", () => {
  // 200 three-byte characters: 600 bytes of UTF-8, so the 256-byte cap lands inside a character.
  const reason = "€".repeat(200)
  const encoded = StreamWire.encodeFrame({
    type: StreamWire.FrameType.RESET,
    streamID: 1,
    code: StreamWire.ResetCode.INTERNAL_ERROR,
    reason,
  })
  const frame = StreamWire.decodeFrame(encoded)
  expect(frame.type).toBe(StreamWire.FrameType.RESET)
  if (frame.type !== StreamWire.FrameType.RESET) return
  // 85 whole characters fit in 255 bytes; the 86th would cross the cap.
  expect(frame.reason).toBe("€".repeat(85))
  expect(() => decoder.decode(new TextEncoder().encode(frame.reason))).not.toThrow()
})

test("GOAWAY reason truncation stops on a code point boundary for multi-byte text", () => {
  const frame = StreamWire.decodeFrame(
    StreamWire.encodeFrame({
      type: StreamWire.FrameType.GOAWAY,
      code: StreamWire.ResetCode.PROTOCOL_ERROR,
      reason: "€".repeat(200),
    }),
  )
  expect(frame.type).toBe(StreamWire.FrameType.GOAWAY)
  if (frame.type !== StreamWire.FrameType.GOAWAY) return
  expect(frame.reason).toBe("€".repeat(85))
})

test("short multi-byte reasons pass through unchanged", () => {
  const frame = StreamWire.decodeFrame(
    StreamWire.encodeFrame({
      type: StreamWire.FrameType.RESET,
      streamID: 2,
      code: StreamWire.ResetCode.CANCELLED,
      reason: "déjà vu €",
    }),
  )
  expect(frame.type).toBe(StreamWire.FrameType.RESET)
  if (frame.type !== StreamWire.FrameType.RESET) return
  expect(frame.reason).toBe("déjà vu €")
})
