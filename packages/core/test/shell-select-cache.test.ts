import { afterEach, describe, expect, test } from "bun:test"
import { chmod, rm, writeFile } from "node:fs/promises"
import path from "path"
import { ShellSelect } from "@opencode/core/shell/select"
import { tmpdir } from "./fixture/tmpdir"

const originalShell = process.env.SHELL

afterEach(() => {
  if (originalShell === undefined) delete process.env.SHELL
  else process.env.SHELL = originalShell
  ShellSelect.resolve.reset()
})

describe("ShellSelect.resolve cache", () => {
  test("stops returning a cached default shell once the file is removed", async () => {
    await using tmp = await tmpdir()
    const shell = path.join(tmp.path, "myshell")
    await writeFile(shell, "#!/bin/sh\nexit 0\n")
    await chmod(shell, 0o755)
    process.env.SHELL = shell
    ShellSelect.resolve.reset()

    expect(ShellSelect.resolve({ priority: "config" })).toBe(shell)

    // The shell is uninstalled mid-session; nothing calls resolve.reset, so
    // the cache itself has to notice instead of handing terminals a path
    // that no longer exists.
    await rm(shell)
    expect(ShellSelect.resolve({ priority: "config" })).not.toBe(shell)
  })

  test("keeps returning the cached shell while it still exists", async () => {
    await using tmp = await tmpdir()
    const shell = path.join(tmp.path, "myshell")
    await writeFile(shell, "#!/bin/sh\nexit 0\n")
    await chmod(shell, 0o755)
    process.env.SHELL = shell
    ShellSelect.resolve.reset()

    expect(ShellSelect.resolve({ priority: "config" })).toBe(shell)
    expect(ShellSelect.resolve({ priority: "config" })).toBe(shell)
  })
})
