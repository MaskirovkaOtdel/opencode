import { describe, expect, test } from "bun:test"
import { statSync } from "node:fs"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import * as NodeFileSystem from "@effect/platform-node/NodeFileSystem"
import { Effect, Layer } from "effect"
import { FSUtil } from "./fs-util.js"

const run = <A>(effect: Effect.Effect<A, FSUtil.Error, FSUtil.Service>) =>
  Effect.runPromise(effect.pipe(Effect.provide(Layer.provide(FSUtil.layer, NodeFileSystem.layer))))

// An explicit mode of 0 is a real request (no permissions at all), not
// "no mode given": both write helpers must chmod it instead of skipping
// the chmod because 0 is falsy. Windows has no POSIX modes to observe,
// so there is nothing to assert there.
describe.skipIf(process.platform === "win32")("FSUtil write modes", () => {
  test("writeJson applies an explicit mode of 0", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "opencode-fs-util-"))
    try {
      const file = path.join(directory, "data.json")
      await run(
        Effect.gen(function* () {
          const fs = yield* FSUtil.Service
          yield* fs.writeJson(file, { ok: true }, 0)
        }),
      )
      expect(statSync(file).mode & 0o777).toBe(0)
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  test("writeWithDirs applies an explicit mode of 0", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "opencode-fs-util-"))
    try {
      const file = path.join(directory, "nested", "data.txt")
      await run(
        Effect.gen(function* () {
          const fs = yield* FSUtil.Service
          yield* fs.writeWithDirs(file, "hello", 0)
        }),
      )
      expect(statSync(file).mode & 0o777).toBe(0)
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  test("writeJson without a mode keeps the default file mode", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "opencode-fs-util-"))
    try {
      const file = path.join(directory, "data.json")
      await run(
        Effect.gen(function* () {
          const fs = yield* FSUtil.Service
          yield* fs.writeJson(file, { ok: true })
        }),
      )
      expect(statSync(file).mode & 0o777).not.toBe(0)
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})
