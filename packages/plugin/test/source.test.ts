import { describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { createPluginSources } from "../src/source.js"

// Poll for a state in milliseconds, returning as soon as it holds.
async function until(check: () => boolean, description: string) {
  const deadline = Date.now() + 10_000
  while (!check()) {
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${description}`)
    await Bun.sleep(1)
  }
}

describe("createPluginSources watch failures", () => {
  // The reads below perform real dynamic imports of temp modules; the
  // per-test timeout covers slow filesystem/import work on loaded runners.
  test(
    "a watch that fails after the module evaluated does not reject the load, on first load or reload",
    async () => {
      const directory = await mkdtemp(path.join(tmpdir(), "opencode-plugin-source-"))
      try {
        const file = path.join(directory, "plugin.js")
        const entrypoint = pathToFileURL(file).href
        const watches: Array<{ reject: (error: Error) => void }> = []
        const sources = createPluginSources(
          () =>
            new Promise<void>((_, reject) => {
              watches.push({ reject })
            }),
        )

        // The module writes a marker when it is evaluated, so the test can
        // reject the still-pending watch only after the load itself is done
        // and the read is waiting on the watchers.
        const load = async (value: number) => {
          const marker = path.join(directory, `evaluated-${value}`)
          await writeFile(
            file,
            [
              `import { writeFileSync } from "node:fs"`,
              `writeFileSync(${JSON.stringify(marker)}, "x")`,
              `export const value = ${value}`,
            ].join("\n"),
          )
          const before = watches.length
          const reading = sources.read(entrypoint)
          await until(() => existsSync(marker), `plugin value ${value} to be evaluated`)
          expect(watches.length).toBeGreaterThan(before)
          for (const watch of watches.splice(0)) watch.reject(new Error("watch failed"))
          const loaded = await reading
          expect((loaded.module as { value: number }).value).toBe(value)
        }

        await load(1)
        await load(2)
        sources.dispose()
      } finally {
        await rm(directory, { recursive: true, force: true })
      }
    },
    15_000,
  )

  test("a watch that always fails does not reject the load", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "opencode-plugin-source-"))
    try {
      const file = path.join(directory, "plugin.js")
      await writeFile(file, `export const value = 1`)
      const sources = createPluginSources(async () => {
        throw new Error("watch failed")
      })
      const loaded = await sources.read(pathToFileURL(file).href)
      expect((loaded.module as { value: number }).value).toBe(1)
      sources.dispose()
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})
