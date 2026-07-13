import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Every placeholder/mock stub added while scaffolding a feature should use
// this exact marker so a leftover one is a mechanical, not a memory, check —
// see MindDock-Phase4-TDD-Plan.md Milestone C. Deliberately not the bare word
// "placeholder": OLLAMA_PLACEHOLDER_API_KEY / LOCAL_ENGINE_PLACEHOLDER_API_KEY
// in src/lib/providerRegistry.ts are real, intentional constants, not
// scaffolding debt, and a naive marker would false-positive on them.
const SCAFFOLDING_MARKER = '__MINDDOCK_PLACEHOLDER__';
const SRC_ROOT = resolve(__dirname, '..');

function listSourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return listSourceFiles(path);
    if (!/\.(ts|tsx)$/.test(entry.name)) return [];
    if (/\.test\.(ts|tsx)$/.test(entry.name)) return [];
    if (path === __filename) return [];
    return [path];
  });
}

describe('no leftover scaffolding placeholders', () => {
  it(`no shipped source file contains the literal marker ${SCAFFOLDING_MARKER}`, () => {
    const offenders = listSourceFiles(SRC_ROOT).filter((file) =>
      readFileSync(file, 'utf-8').includes(SCAFFOLDING_MARKER)
    );

    expect(offenders).toEqual([]);
  });
});
