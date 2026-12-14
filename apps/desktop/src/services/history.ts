import { profileKey } from "./profile";
import { useLayoutEffect, useRef } from "react";
import type { KinetikDocument } from "@kinetik/shared";

export function useEditHistory(
  doc: KinetikDocument | null,
  restore: (snapshot: KinetikDocument) => void,
) {
  const state = useRef<{
    past: KinetikDocument[];
    future: KinetikDocument[];
    last: KinetikDocument | null;
    travel: boolean;
  }>({ past: [], future: [], last: null, travel: false });
  useLayoutEffect(() => {
    const h = state.current;
    if (!doc || doc.id !== h.last?.id) {
      h.past = [];
      h.future = [];
    } else if (doc !== h.last && !h.travel) {
      h.past.push(h.last);
      if (h.past.length > 100) h.past.shift();
      h.future = [];
    }
    h.travel = false;
    h.last = doc;
  }, [doc]);
  return (redo = false) => {
    const h = state.current;
    if (!doc) return;
    const snapshot = (redo ? h.future : h.past).pop();
    if (!snapshot) return;
    (redo ? h.past : h.future).push(doc);
    h.travel = true;
    restore(snapshot);
  };
}

let db: Promise<IDBDatabase> | undefined;
function open() {
  return (db ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(profileKey("kinetik.versions"), 1);
    request.onupgradeneeded = () => request.result.createObjectStore("history");
    request.onerror = () => {
      db = undefined;
      reject(request.error);
    };
    request.onsuccess = () => {
      const connection = request.result;
      connection.onversionchange = () => {
        connection.close();
        db = undefined;
      };
      resolve(connection);
    };
  }));
}
export async function versions(id: string, save?: KinetikDocument) {
  const database = await open();
  return new Promise<KinetikDocument[]>((resolve, reject) => {
    const transaction = database.transaction(
      "history",
      save ? "readwrite" : "readonly",
    );
    const store = transaction.objectStore("history");
    const request = store.get(id);
    let list: KinetikDocument[] = [];
    request.onsuccess = () => {
      list = request.result ?? [];
      if (save && list[0]?.updatedAtIso !== save.updatedAtIso) {
        const { pinCode: _pinCode, ...copy } = save;
        list = [copy, ...list].slice(0, 20);
        store.put(list, id);
      }
    };
    transaction.oncomplete = () => resolve(list);
    transaction.onabort = () => reject(transaction.error);
  });
}
