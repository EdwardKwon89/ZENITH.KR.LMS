// TASK-B-399 PR2 (Aiden 권고): 클라이언트 trim()과 DB BTRIM 제거 문자 차이 값 비교.
// 구현 전 이 파일은 현재 마이그레이션을 읽어 차이를 계산하므로 통과할 수 있으나,
// 모드 정규화 구현(클라이언트 trim)과 함께 계약 문서로 남는다.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const MIGRATION = 'supabase/migrations/20261130090100_task_b399_create_order_atomic_v8.sql';

function dbTrimChars(): string {
  const source = readFileSync(path.join(process.cwd(), MIGRATION), 'utf8');
  const match = source.match(/BTRIM\(p_payload->>'shipper_company',\s*E'((?:[^'\\]|\\.)*)'\)/);
  if (!match) throw new Error('BTRIM 문자 리터럴을 찾을 수 없습니다');
  return match[1].replace(/\\(u[0-9a-fA-F]{4}|t|n|r|\\)/g, (_all, token: string) => {
    if (token.startsWith('u')) return String.fromCharCode(parseInt(token.slice(1), 16));
    return ({ t: '\t', n: '\n', r: '\r', '\\': '\\' } as Record<string, string>)[token];
  });
}

function dbBtrim(value: string, chars: string): string {
  let start = 0;
  let end = value.length;
  while (start < end && chars.includes(value[start])) start += 1;
  while (end > start && chars.includes(value[end - 1])) end -= 1;
  return value.slice(start, end);
}

describe('TASK-B-399 PR2 — JS trim() vs DB BTRIM 제거 문자 차이', () => {
  it('TC-PR2-20: DB 제거 문자는 6종(공백·탭·개행·CR·NBSP·전각공백)이다', () => {
    const chars = dbTrimChars();
    expect(Array.from(chars)).toEqual([' ', '\t', '\n', '\r', '\u00A0', '\u3000']);
  });

  it('TC-PR2-21: 6종 경계 공백은 JS trim과 DB BTRIM 결과가 같다', () => {
    const raw = ' \t\n\r\u00A0\u3000Acme Co\u3000\u00A0\r\n\t ';
    expect(raw.trim()).toBe('Acme Co');
    expect(dbBtrim(raw, dbTrimChars())).toBe('Acme Co');
  });

  it('TC-PR2-22: U+2003(EM SPACE)은 JS trim만 제거하고 DB BTRIM은 유지한다', () => {
    const raw = '\u2003Acme Co\u2003';
    expect(raw.trim()).toBe('Acme Co');
    expect(dbBtrim(raw, dbTrimChars())).toBe('\u2003Acme Co\u2003');
  });

  it('TC-PR2-23: U+FEFF(BOM)도 JS trim만 제거하고 DB BTRIM은 유지한다', () => {
    const raw = '\uFEFFAcme Co\uFEFF';
    expect(raw.trim()).toBe('Acme Co');
    expect(dbBtrim(raw, dbTrimChars())).toBe('\uFEFFAcme Co\uFEFF');
  });
});
