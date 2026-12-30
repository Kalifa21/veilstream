export interface DiagnosticEntry {
  id: number;
  timestamp: string;
  source: string;
  stage?: string;
  code?: string;
  summary: string;
  raw: string;
}

const MAX_ENTRIES = 25;

let nextId = 1;
let entries: DiagnosticEntry[] = [];
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(
      value,
      (_key, item: unknown) => (typeof item === "bigint" ? item.toString() : item),
      2,
    );
  } catch {
    return String(value);
  }
}

function serializeError(err: unknown, depth = 0): string {
  if (depth > 3) return "[max depth]";
  if (err instanceof Error) {
    const rec = err as Error & {
      code?: unknown;
      shortMessage?: unknown;
      action?: unknown;
      reason?: unknown;
      data?: unknown;
      info?: unknown;
      cause?: unknown;
    };
    const parts: string[] = [`message: ${rec.message}`];
    if (rec.code !== undefined) parts.push(`code: ${String(rec.code)}`);
    if (rec.shortMessage !== undefined) parts.push(`shortMessage: ${String(rec.shortMessage)}`);
    if (rec.action !== undefined) parts.push(`action: ${String(rec.action)}`);
    if (rec.reason !== undefined) parts.push(`reason: ${String(rec.reason)}`);
    if (rec.data !== undefined) parts.push(`data: ${safeStringify(rec.data)}`);
    if (rec.info !== undefined) parts.push(`info: ${safeStringify(rec.info)}`);
    if (rec.cause !== undefined) parts.push(`cause:\n${serializeError(rec.cause, depth + 1)}`);
    return parts.join("\n");
  }
  if (typeof err === "object" && err !== null) {
    return safeStringify(err);
  }
  return String(err);
}

function extractCode(err: unknown): string | undefined {
  if (typeof err !== "object" || err === null) return undefined;
  const code = (err as { code?: unknown }).code;
  return code !== undefined ? String(code) : undefined;
}

export function recordDiagnostic(params: {
  source: string;
  stage?: string;
  summary: string;
  error: unknown;
}): DiagnosticEntry {
  const entry: DiagnosticEntry = {
    id: nextId++,
    timestamp: new Date().toLocaleTimeString(),
    source: params.source,
    stage: params.stage,
    code: extractCode(params.error),
    summary: params.summary,
    raw: serializeError(params.error),
  };
  entries = [entry, ...entries].slice(0, MAX_ENTRIES);
  emit();
  return entry;
}

export function getDiagnostics(): readonly DiagnosticEntry[] {
  return entries;
}

export function clearDiagnostics(): void {
  entries = [];
  emit();
}

export function subscribeDiagnostics(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
