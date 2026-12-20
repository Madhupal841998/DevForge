const databaseName = 'devforge-browser-data'
const storeName = 'sql-practice-databases'
let databaseRequest

function openDatabase() {
  if (!globalThis.indexedDB) {
    return Promise.reject(new Error('IndexedDB is unavailable in this browser. Enable browser storage to save SQL practice data.'))
  }
  if (!databaseRequest) {
    databaseRequest = new Promise((resolve, reject) => {
      const request = globalThis.indexedDB.open(databaseName, 1)
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(storeName)) {
          request.result.createObjectStore(storeName, { keyPath: 'dataset' })
        }
      }
      request.onsuccess = () => {
        request.result.onversionchange = () => {
          request.result.close()
          databaseRequest = null
        }
        resolve(request.result)
      }
      request.onerror = () => reject(request.error || new Error('Could not open browser storage.'))
      request.onblocked = () => reject(new Error('Browser storage is blocked by another open DevForge tab.'))
    }).catch((error) => {
      databaseRequest = null
      throw error
    })
  }
  return databaseRequest
}

export async function loadPracticeDatabase(dataset) {
  const database = await openDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, 'readonly')
    const request = transaction.objectStore(storeName).get(dataset)
    request.onsuccess = () => resolve(request.result?.bytes ? new Uint8Array(request.result.bytes) : null)
    request.onerror = () => reject(request.error || new Error('Could not read SQL practice data from browser storage.'))
    transaction.onabort = () => reject(transaction.error || new Error('Could not read SQL practice data from browser storage.'))
  })
}

export async function savePracticeDatabase(dataset, bytes) {
  const database = await openDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, 'readwrite')
    transaction.objectStore(storeName).put({ dataset, bytes })
    transaction.oncomplete = resolve
    transaction.onerror = () => reject(transaction.error || new Error('Could not save SQL practice data in browser storage.'))
    transaction.onabort = () => reject(transaction.error || new Error('Could not save SQL practice data in browser storage.'))
  })
}
