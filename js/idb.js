// Pembungkus kecil IndexedDB: penyimpanan kunci-nilai + antrean operasi (outbox).

let dbp;
function db() {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open('papan-rpk', 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        d.createObjectStore('kv');
        d.createObjectStore('outbox', { keyPath: 'seq', autoIncrement: true });
        d.createObjectStore('files');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbp;
}

async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(store, mode);
    const s = t.objectStore(store);
    const r = fn(s);
    t.oncomplete = () => resolve(r && 'result' in r ? r.result : r);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export const kv = {
  get: k => tx('kv', 'readonly', s => s.get(k)),
  set: (k, v) => tx('kv', 'readwrite', s => s.put(v, k)),
  del: k => tx('kv', 'readwrite', s => s.delete(k)),
};

export const files = {
  get: k => tx('files', 'readonly', s => s.get(k)),
  set: (k, v) => tx('files', 'readwrite', s => s.put(v, k)),
  delPrefix: prefix => tx('files', 'readwrite', s => {
    s.openCursor(IDBKeyRange.bound(prefix, prefix + '\uffff')).onsuccess = e => {
      const c = e.target.result;
      if (c) { c.delete(); c.continue(); }
    };
  }),
};

export const outbox = {
  add: op => tx('outbox', 'readwrite', s => s.add(op)),
  addMany: ops => tx('outbox', 'readwrite', s => { ops.forEach(op => s.add(op)); return null; }),
  all: () => tx('outbox', 'readonly', s => s.getAll()),
  del: seq => tx('outbox', 'readwrite', s => s.delete(seq)),
  clear: () => tx('outbox', 'readwrite', s => s.clear()),
};

export async function clearAll() {
  await tx('kv', 'readwrite', s => s.clear());
  await tx('outbox', 'readwrite', s => s.clear());
  await tx('files', 'readwrite', s => s.clear());
}
