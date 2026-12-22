import { describe, expect, test } from 'vitest'
import { createDrafts, MAX_DRAFTS, type DraftStorage } from './drafts'

function memory(): DraftStorage {
  const kept = new Map<string, string>()
  return { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v) }
}

describe('drafts', () => {
  test('what was typed is there again in a new window', () => {
    const storage = memory()
    createDrafts(storage, 'main').set('memo', '寫到一半')
    expect(createDrafts(storage, 'main').get('memo')).toBe('寫到一半')
  })

  test('two windows open at once keep their own', () => {
    const storage = memory()
    const [main, float] = [createDrafts(storage, 'main'), createDrafts(storage, 'float')]
    main.set('memo', 'a')
    float.set('memo', 'b')
    expect(createDrafts(storage, 'main').get('memo')).toBe('a')
  })

  test('null forgets it', () => {
    const storage = memory()
    const drafts = createDrafts(storage, 'main')
    drafts.set('memo', 'x')
    drafts.set('memo', null)
    expect(drafts.get('memo')).toBeNull()
    expect(createDrafts(storage, 'main').get('memo')).toBeNull()
  })

  test('only the newest are kept', () => {
    const drafts = createDrafts(memory(), 'main')
    for (let i = 0; i <= MAX_DRAFTS; i++) drafts.set(`step:${i}`, 'x')
    expect(drafts.get('step:0')).toBeNull()
    expect(drafts.get(`step:${MAX_DRAFTS}`)).toBe('x')
  })

  test('broken or full storage still keeps them while the window is open', () => {
    const full: DraftStorage = {
      getItem: () => '{broken',
      setItem: () => {
        throw new Error('full')
      },
    }
    const drafts = createDrafts(full, 'main')
    drafts.set('memo', 'x')
    expect(drafts.get('memo')).toBe('x')
  })
})
