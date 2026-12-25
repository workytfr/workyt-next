/**
 * Dessins et fichiers du brouillon, gardés dans le navigateur (IndexedDB :
 * localStorage n'accepte ni fichiers ni plusieurs mégaoctets).
 *
 * Une entrée par compte : sur un ordinateur partagé, un élève ne retrouve pas
 * les fichiers d'un autre.
 */
const DB = "workyt-fiche-brouillon";
const STORE = "fichiers";

function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest): Promise<T | undefined> {
    return new Promise((resolve, reject) => {
        const open = indexedDB.open(DB, 1);
        open.onupgradeneeded = () => open.result.createObjectStore(STORE);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
            const db = open.result;
            const tx = db.transaction(STORE, mode);
            const request = action(tx.objectStore(STORE));
            // Attendre la transaction, pas la requête : c'est elle qui garantit l'écriture
            tx.oncomplete = () => {
                db.close();
                resolve(request.result);
            };
            tx.onabort = () => {
                db.close();
                reject(tx.error);
            };
        };
    });
}

export async function loadDraftFiles(owner: string): Promise<File[]> {
    const saved: unknown = await run("readonly", (s) => s.get(owner));
    return Array.isArray(saved) ? saved.filter((f): f is File => f instanceof File) : [];
}

export async function saveDraftFiles(owner: string, files: File[]): Promise<void> {
    await run<IDBValidKey>("readwrite", (s) => (files.length ? s.put(files, owner) : s.delete(owner)));
}
