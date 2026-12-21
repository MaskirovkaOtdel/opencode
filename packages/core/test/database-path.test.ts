import { Database } from "bun:sqlite"
import { describe, expect, test } from "bun:test"
import { drizzle } from "drizzle-orm/bun-sqlite"
import { sqliteTable, text } from "drizzle-orm/sqlite-core"
import { directoryColumn } from "@opencode/core/database/path"

const Table = sqliteTable("path_probe", {
  id: text().primaryKey(),
  directory: directoryColumn().notNull(),
})

const setup = (directory: string) => {
  const sqlite = new Database(":memory:")
  sqlite.run("create table path_probe (id text primary key, directory text not null)")
  sqlite.query("insert into path_probe (id, directory) values (?, ?)").run("one", directory)
  return drizzle({ client: sqlite })
}

describe("directoryColumn", () => {
  test("reads back a legacy row whose directory is not a path", async () => {
    // Older builds could store a URL here; hydrating that row used to throw
    // and fail the whole query (the session list 500 in #50401).
    const db = setup("https://example.com/some/project")
    expect(await db.select().from(Table)).toEqual([{ id: "one", directory: "https://example.com/some/project" }])
  })

  test("reads back a relative legacy value untouched", async () => {
    const db = setup("relative/project")
    expect(await db.select().from(Table)).toEqual([{ id: "one", directory: "relative/project" }])
  })

  test("still normalizes real directories and keeps the empty legacy value", async () => {
    expect(await setup("/tmp/project").select().from(Table)).toEqual([{ id: "one", directory: "/tmp/project" }])
    expect(await setup("").select().from(Table)).toEqual([{ id: "one", directory: "" }])
  })

  test("writes still require an absolute path", async () => {
    const db = setup("/tmp/project")
    let error: unknown
    try {
      await db.insert(Table).values({ id: "two", directory: "https://example.com/x" })
    } catch (caught) {
      error = caught
    }
    expect(String(error)).toContain("Path is not absolute")
  })
})
