export interface NumberedMermaidLine {
  readonly lineNumber: number
  readonly text: string
}

export function* numberedMermaidLines(content: string): Generator<NumberedMermaidLine> {
  const lines = content.split(/\r?\n/)
  for (let index = 0; index < lines.length; index += 1) {
    yield { lineNumber: index + 1, text: lines[index]!.trim() }
  }
}

export function* meaningfulNumberedMermaidLines(content: string): Generator<NumberedMermaidLine> {
  for (const line of numberedMermaidLines(content)) {
    if (line.text && !line.text.startsWith("%%")) yield line
  }
}

export function firstMeaningfulMermaidLine(content: string): string | undefined {
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (line && !line.startsWith("%%")) return line
  }
  return undefined
}

/**
 * Removes a trailing `%%` comment from one statement line. `%%` inside a bracketed label
 * (`[...]`, `(...)`, `{...}`), a double-quoted string, or a `|...|` edge label is text, not a
 * comment, mirroring the scanners in the flowchart parser.
 */
export function stripMermaidTrailingComment(value: string): string {
  const closes: Record<string, string> = { "[": "]", "(": ")", "{": "}" }
  const stack: string[] = []
  let quoted = false
  let edgeLabel = false

  for (let index = 0; index < value.length - 1; index += 1) {
    const character = value[index]!
    if (quoted) {
      if (character === '"' && value[index - 1] !== "\\") quoted = false
      continue
    }
    if (character === '"') {
      quoted = true
      continue
    }
    if (character in closes) {
      stack.push(character)
      continue
    }
    if (stack.length > 0 && character === closes[stack.at(-1)!]) {
      stack.pop()
      continue
    }
    if (stack.length === 0 && character === "|") {
      edgeLabel = !edgeLabel
      continue
    }
    if (stack.length === 0 && !edgeLabel && character === "%" && value[index + 1] === "%") {
      return value.slice(0, index).trimEnd()
    }
  }
  return value
}

export function stripMermaidQuotes(value: string): string {
  const trimmed = value.trim()
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return decodeMermaidText(trimmed.slice(1, -1))
  }
  return decodeMermaidText(trimmed)
}

export function decodeMermaidText(value: string): string {
  return decodeHTMLStrict(value)
}
import { decodeHTMLStrict } from "entities"
