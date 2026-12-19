import { describe, expect, mock, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { pathToFileURL } from "node:url"

// Bun cannot run the Node source preparation (it has no
// `node:module` registerHooks), so stand in for `#plugin-source` here to
// test the generation lifecycle `createPluginSources` owns: which
// generation's dispose runs, and when. The stand-in's dispose is the
// function `source.node.ts` backs with `hook.deregister()`.
const disposed: Array<string> = []
let generation = 0
mock.module("#plugin-source", () => ({
  prepareSource: async () => {
    const version = `generation-${++generation}`
    return {
      version,
      load: async () => ({ version }),
      dispose: () => {
        disposed.push(version)
      },
    }
  },
}))

const { createPluginSources } = await import("../src/source.js")

describe("createPluginSources generation lifecycle", () => {
  test("a reload disposes the superseded generation, and dispose() disposes the current one", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "opencode-plugin-lifecycle-"))
    try {
      const file = path.join(directory, "plugin.js")
      const entrypoint = pathToFileURL(file).href
      const sources = createPluginSources(async () => {})

      await writeFile(file, `export const value = 1`)
      const first = await sources.read(entrypoint)
      expect(first.version).toBe("generation-1")
      expect(disposed).toEqual([])

      // Unchanged files return the cached attempt: no new generation.
      const cached = await sources.read(entrypoint)
      expect(cached.version).toBe("generation-1")
      expect(disposed).toEqual([])

      await writeFile(file, `export const value = 2`)
      const reloaded = await sources.read(entrypoint)
      expect(reloaded.version).toBe("generation-2")
      expect(disposed).toEqual(["generation-1"])

      sources.dispose()
      expect(disposed).toEqual(["generation-1", "generation-2"])
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})
