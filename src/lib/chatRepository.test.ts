import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockDb = {
  execute: vi.fn().mockResolvedValue({ rowsAffected: 1, lastInsertId: 1 }),
  select: vi.fn().mockResolvedValue([]),
};

vi.mock('@tauri-apps/plugin-sql', () => ({
  default: { load: vi.fn().mockResolvedValue(mockDb) },
}));

// nanoid is mocked so createChat/appendMessage tests can assert on a known id
// instead of pattern-matching whatever nanoid happens to generate.
vi.mock('nanoid', () => ({ nanoid: vi.fn(() => 'generated-id') }));

const { nanoid } = await import('nanoid');
const {
  createChat,
  appendMessage,
  listChats,
  loadChat,
  deleteChat,
  searchChats,
} = await import('./chatRepository');

beforeEach(() => {
  mockDb.execute.mockClear();
  mockDb.select.mockClear();
  mockDb.execute.mockResolvedValue({ rowsAffected: 1, lastInsertId: 1 });
  mockDb.select.mockResolvedValue([]);
  vi.mocked(nanoid).mockClear();
  vi.mocked(nanoid).mockReturnValue('generated-id');
});

describe('createChat', () => {
  it('inserts a row into chats with the given title, provider, and model', async () => {
    await createChat('New chat', 'openai', 'gpt-5');

    expect(mockDb.execute).toHaveBeenCalledTimes(1);
    const [sql, params] = mockDb.execute.mock.calls[0];
    expect(sql).toMatch(/INSERT INTO chats/i);
    expect(params).toEqual([
      'generated-id',
      'New chat',
      'openai',
      'gpt-5',
      expect.any(Number),
      expect.any(Number),
    ]);
  });

  it('generates a nanoid for the chat id rather than requiring the caller to supply one', async () => {
    const id = await createChat('New chat', 'openai', 'gpt-5');

    expect(nanoid).toHaveBeenCalled();
    expect(id).toBe('generated-id');
  });
});

describe('appendMessage', () => {
  it('inserts a row into messages with an incrementing sequence number within its chat', async () => {
    mockDb.select.mockResolvedValueOnce([{ nextSequence: 3 }]);

    await appendMessage('chat-1', { role: 'assistant', content: 'hello' });

    const insertCall = mockDb.execute.mock.calls.find(([sql]) =>
      /INSERT INTO messages/i.test(sql)
    );
    expect(insertCall).toBeDefined();
    const [, params] = insertCall!;
    expect(params).toContain(3);
  });

  it('stores the reasoning field as null when the response had no reasoning part', async () => {
    await appendMessage('chat-1', { role: 'assistant', content: 'hello' });

    const insertCall = mockDb.execute.mock.calls.find(([sql]) =>
      /INSERT INTO messages/i.test(sql)
    );
    const [, params] = insertCall!;
    expect(params).toContain(null);
    expect(params).not.toContain(undefined);
  });

  it("updates the parent chat's updated_at when a message is appended", async () => {
    await appendMessage('chat-1', { role: 'user', content: 'hi' });

    const updateCall = mockDb.execute.mock.calls.find(([sql]) =>
      /UPDATE chats/i.test(sql)
    );
    expect(updateCall).toBeDefined();
    const [sql, params] = updateCall!;
    expect(sql).toMatch(/updated_at/i);
    expect(params).toContain('chat-1');
  });
});

describe('listChats / loadChat', () => {
  it('listChats returns chats ordered by updated_at descending', async () => {
    await listChats();

    const [sql] = mockDb.select.mock.calls[0];
    expect(sql).toMatch(/ORDER BY updated_at DESC/i);
  });

  it('loadChat returns messages ordered by sequence, not by insertion order or created_at', async () => {
    await loadChat('chat-1');

    const [sql, params] = mockDb.select.mock.calls[0];
    expect(sql).toMatch(/ORDER BY sequence/i);
    expect(params).toEqual(['chat-1']);
  });
});

describe('deleteChat', () => {
  it("removes the chat and relies on the schema's ON DELETE CASCADE, without a separate messages DELETE call", async () => {
    await deleteChat('chat-1');

    expect(mockDb.execute).toHaveBeenCalledTimes(1);
    const [sql, params] = mockDb.execute.mock.calls[0];
    expect(sql).toMatch(/DELETE FROM chats/i);
    expect(sql).not.toMatch(/messages/i);
    expect(params).toEqual(['chat-1']);
  });
});

describe('searchChats', () => {
  it('is case-insensitive', async () => {
    await searchChats('OpenAI');

    const [sql, params] = mockDb.select.mock.calls[0];
    expect(sql).toMatch(/LOWER\(title\)/i);
    expect(params).toEqual(['%openai%']);
  });

  it('an empty query returns the same result as listChats, not an empty array', async () => {
    const fakeChats = [{ id: 'a' }];
    mockDb.select.mockResolvedValueOnce(fakeChats);

    const result = await searchChats('');

    const [sql] = mockDb.select.mock.calls[0];
    expect(sql).toMatch(/ORDER BY updated_at DESC/i);
    expect(sql).not.toMatch(/LIKE/i);
    expect(result).toBe(fakeChats);
  });
});
