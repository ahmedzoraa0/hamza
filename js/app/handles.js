const IDB_NAME = 'HamzaMediaPlayerDB';
const IDB_VERSION = 1;
const IDB_STORE = 'handles';

export function createHandleStore(log) {
  async function transact(key, method, value) {
    const db = await new Promise((resolve, reject) => {
      const open = indexedDB.open(IDB_NAME, IDB_VERSION);
      open.onupgradeneeded = () => {
        if (!open.result.objectStoreNames.contains(IDB_STORE)) open.result.createObjectStore(IDB_STORE);
      };
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, method === 'get' ? 'readonly' : 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        const req = method === 'put' ? store.put(value, key) : store[method](key);
        tx.oncomplete = () => resolve(method === 'get' ? req.result ?? null : true);
        tx.onabort = () => reject(tx.error ?? new Error('Handle transaction aborted'));
      });
    } finally {
      db.close();
    }
  }

  return {
    putHandle: (key, value) => transact(key, 'put', value).catch(error => { log('idb.putHandle', error); return false; }),
    getHandle: key => transact(key, 'get').catch(error => { log('idb.getHandle', error); return null; }),
    deleteHandle: key => transact(key, 'delete').catch(error => { log('idb.deleteHandle', error); return false; })
  };
}
