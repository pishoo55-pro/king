// ============================================================================
// Simple JSON Store — zero-config persistent storage
// ============================================================================
// This module provides a simple key-value store backed by:
//   - Production (Vercel): Vercel KV (@vercel/kv) if KV_REST_API_URL is set
//   - Local dev / fallback: in-memory Map (resets on server restart)
//
// For the MVP scope (~1,000 complaints, single admin, 1 year), this is
// perfectly sufficient. The data is stored as JSON arrays/objects per
// collection name.
//
// To enable Vercel KV (free tier, 30,000 commands/month):
//   1. Go to Vercel dashboard → Storage → Create KV database
//   2. Connect it to your project
//   3. Vercel auto-injects KV_REST_API_URL + KV_REST_API_TOKEN
//
// If KV is not configured, the app still works in-memory (data resets on
// restart). For production, Vercel KV is strongly recommended.
// ============================================================================

// Type for the store interface
interface Store {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
  del(key: string): Promise<void>;
  keys(pattern: string): Promise<string[]>;
}

// ---------------------------------------------------------------------------
// Vercel KV store (production)
// ---------------------------------------------------------------------------
let kvStore: Store | null = null;
let kvChecked = false;

async function getKvStore(): Promise<Store | null> {
  // Only check once per process
  if (kvChecked) return kvStore;
  kvChecked = true;

  // Check if Vercel KV env vars are set
  if (!process.env.KV_REST_API_URL || !process.env.KV_REST_API_TOKEN) {
    return null;
  }

  try {
    // Dynamically import to avoid hard dependency if not using KV
    const { kv } = await import("@vercel/kv");
    kvStore = {
      async get<T>(key: string): Promise<T | null> {
        const raw = await kv.get<string>(key);
        if (!raw) return null;
        try {
          return JSON.parse(raw) as T;
        } catch {
          return raw as unknown as T;
        }
      },
      async set<T>(key: string, value: T): Promise<void> {
        await kv.set(key, JSON.stringify(value));
      },
      async del(key: string): Promise<void> {
        await kv.del(key);
      },
      async keys(pattern: string): Promise<string[]> {
        return await kv.keys(pattern);
      },
    };
    console.log("[store] Using Vercel KV for persistent storage");
    return kvStore;
  } catch (e) {
    console.warn("[store] @vercel/kv not available, using in-memory store:", e);
    return null;
  }
}

// ---------------------------------------------------------------------------
// In-memory store (local dev / fallback)
// ---------------------------------------------------------------------------
const memory = new Map<string, string>();

const memoryStore: Store = {
  async get<T>(key: string): Promise<T | null> {
    const raw = memory.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },
  async set<T>(key: string, value: T): Promise<void> {
    memory.set(key, JSON.stringify(value));
  },
  async del(key: string): Promise<void> {
    memory.delete(key);
  },
  async keys(pattern: string): Promise<string[]> {
    // Simple pattern matching: convert "prefix:*" to prefix test
    const prefix = pattern.replace(/\*$/, "");
    return Array.from(memory.keys()).filter((k) => k.startsWith(prefix));
  },
};

// ---------------------------------------------------------------------------
// Get the active store (KV if configured, else memory)
// ---------------------------------------------------------------------------
async function getStore(): Promise<Store> {
  const kv = await getKvStore();
  return kv ?? memoryStore;
}

// ---------------------------------------------------------------------------
// Collection helpers — each "collection" is a JSON array stored under a key
// ---------------------------------------------------------------------------
export interface WithId {
  id: number;
}

/**
 * Read all items from a collection.
 */
export async function findAll<T>(collection: string): Promise<T[]> {
  const store = await getStore();
  const items = await store.get<T[]>(`collection:${collection}`);
  return items || [];
}

/**
 * Find a single item by a field value.
 */
export async function findOne<T>(
  collection: string,
  predicate: (item: T) => boolean,
): Promise<T | null> {
  const items = await findAll<T>(collection);
  return items.find(predicate) || null;
}

/**
 * Insert a new item into a collection. Auto-assigns an incrementing ID.
 */
export async function insert<T extends WithId>(
  collection: string,
  item: Omit<T, "id"> & Partial<Pick<T, "id">>,
): Promise<T> {
  const items = await findAll<T & WithId>(collection);
  const maxId = items.reduce((max, it) => Math.max(max, it.id || 0), 0);
  const newItem = { ...item, id: item.id || maxId + 1 } as T;
  items.push(newItem);
  const store = await getStore();
  await store.set(`collection:${collection}`, items);
  return newItem;
}

/**
 * Update an item by ID.
 */
export async function updateById<T extends WithId>(
  collection: string,
  id: number,
  updates: Partial<T>,
): Promise<T | null> {
  const items = await findAll<T & WithId>(collection);
  const idx = items.findIndex((it) => it.id === id);
  if (idx === -1) return null;
  items[idx] = { ...items[idx], ...updates, id };
  const store = await getStore();
  await store.set(`collection:${collection}`, items);
  return items[idx];
}

/**
 * Count items in a collection.
 */
export async function count(collection: string): Promise<number> {
  const items = await findAll(collection);
  return items.length;
}

/**
 * Replace the entire contents of a collection (used by the seeder).
 */
export async function replaceAll<T>(
  collection: string,
  items: T[],
): Promise<void> {
  const store = await getStore();
  await store.set(`collection:${collection}`, items);
}

/**
 * Set a single key-value pair (for settings).
 */
export async function getValue<T>(key: string): Promise<T | null> {
  const store = await getStore();
  return store.get<T>(`kv:${key}`);
}

export async function setValue<T>(key: string, value: T): Promise<void> {
  const store = await getStore();
  await store.set(`kv:${key}`, value);
}

/**
 * Check whether the store is using Vercel KV (true) or in-memory (false).
 */
export async function isUsingPersistentStore(): Promise<boolean> {
  const kv = await getKvStore();
  return kv !== null;
}
