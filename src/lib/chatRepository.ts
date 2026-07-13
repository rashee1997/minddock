import Database from '@tauri-apps/plugin-sql';
import { nanoid } from 'nanoid';

const DB_PATH = 'sqlite:minddock.db';

let dbPromise: ReturnType<typeof Database.load> | null = null;
function getDb() {
  if (!dbPromise) {
    dbPromise = Database.load(DB_PATH);
  }
  return dbPromise;
}

export interface ChatRow {
  id: string;
  title: string;
  provider_id: string;
  model_id: string;
  created_at: number;
  updated_at: number;
}

export interface MessageRow {
  id: string;
  chat_id: string;
  role: 'user' | 'assistant';
  content: string;
  reasoning: string | null;
  created_at: number;
  sequence: number;
}

export interface NewMessage {
  role: 'user' | 'assistant';
  content: string;
  reasoning?: string | null;
}

export async function createChat(
  title: string,
  providerId: string,
  modelId: string
): Promise<string> {
  const db = await getDb();
  const id = nanoid();
  const now = Date.now();
  await db.execute(
    'INSERT INTO chats (id, title, provider_id, model_id, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6)',
    [id, title, providerId, modelId, now, now]
  );
  return id;
}

export async function appendMessage(chatId: string, message: NewMessage): Promise<string> {
  const db = await getDb();
  const id = nanoid();
  const now = Date.now();

  const rows = await db.select<{ nextSequence: number }[]>(
    'SELECT COALESCE(MAX(sequence), -1) + 1 AS nextSequence FROM messages WHERE chat_id = $1',
    [chatId]
  );
  const nextSequence = rows[0]?.nextSequence ?? 0;

  await db.execute(
    'INSERT INTO messages (id, chat_id, role, content, reasoning, created_at, sequence) VALUES ($1, $2, $3, $4, $5, $6, $7)',
    [id, chatId, message.role, message.content, message.reasoning ?? null, now, nextSequence]
  );
  await db.execute('UPDATE chats SET updated_at = $1 WHERE id = $2', [now, chatId]);

  return id;
}

export async function listChats(): Promise<ChatRow[]> {
  const db = await getDb();
  return db.select<ChatRow[]>('SELECT * FROM chats ORDER BY updated_at DESC');
}

export async function loadChat(chatId: string): Promise<MessageRow[]> {
  const db = await getDb();
  return db.select<MessageRow[]>(
    'SELECT * FROM messages WHERE chat_id = $1 ORDER BY sequence',
    [chatId]
  );
}

export async function deleteChat(chatId: string): Promise<void> {
  const db = await getDb();
  // Deliberately a single statement: messages are removed via the schema's
  // ON DELETE CASCADE (see src-tauri/migrations/0001_init.sql), not a second
  // manual DELETE here — see MindDock-Phase3-TDD-Plan.md section 2, test 8.
  await db.execute('DELETE FROM chats WHERE id = $1', [chatId]);
}

export async function searchChats(query: string): Promise<ChatRow[]> {
  if (query === '') {
    return listChats();
  }
  const db = await getDb();
  return db.select<ChatRow[]>(
    'SELECT * FROM chats WHERE LOWER(title) LIKE $1 ORDER BY updated_at DESC',
    [`%${query.toLowerCase()}%`]
  );
}
