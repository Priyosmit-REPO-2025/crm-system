import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  getDocs,
  writeBatch,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase/config';
import {
  INITIAL_USERS,
  INITIAL_LEADS,
  INITIAL_CUSTOMERS,
  INITIAL_DEALS,
  INITIAL_ACTIVITIES,
  INITIAL_TICKETS,
  INITIAL_AUDIT_LOGS,
} from '../data/seedData';

const STORAGE_PREFIX = 'pulsecrm_v1_';
const DEMO_ACTIVE_KEY = 'pulsecrm_v1_demo_active';
const CUSTOM_BACKUP_KEY = 'pulsecrm_v1_custom_backup';

const DATA_COLLECTIONS = ['leads', 'customers', 'deals', 'activities', 'tickets'];

const DEFAULT_DATA = {
  users: INITIAL_USERS,
  leads: INITIAL_LEADS,
  customers: INITIAL_CUSTOMERS,
  deals: INITIAL_DEALS,
  activities: INITIAL_ACTIVITIES,
  tickets: INITIAL_TICKETS,
  auditLogs: INITIAL_AUDIT_LOGS,
};

const DEMO_DOC_IDS = new Set(
  DATA_COLLECTIONS.flatMap((col) => (DEFAULT_DATA[col] || []).map((item) => item.id))
);

const localListeners = {};

function getLocalCollection(name) {
  const key = STORAGE_PREFIX + name;
  const raw = localStorage.getItem(key);
  if (!raw) {
    const initial = DEFAULT_DATA[name] || [];
    localStorage.setItem(key, JSON.stringify(initial));
    return initial;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return DEFAULT_DATA[name] || [];
  }
}

function saveLocalCollection(name, items) {
  localStorage.setItem(STORAGE_PREFIX + name, JSON.stringify(items));
  if (localListeners[name]) {
    localListeners[name].forEach((cb) => cb(items));
  }
}

export function subscribeCollection(name, callback) {
  if (isFirebaseConfigured && db) {
    const colRef = collection(db, name);
    return onSnapshot(
      colRef,
      (snapshot) => {
        const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        items.sort((a, b) => {
          const ta = new Date(a.createdAt || a.timestamp || 0).getTime();
          const tb = new Date(b.createdAt || b.timestamp || 0).getTime();
          return tb - ta;
        });
        callback(items);
      },
      (err) => {
        console.error(`Firestore listener error (${name}):`, err);
      }
    );
  }

  if (!localListeners[name]) localListeners[name] = new Set();
  localListeners[name].add(callback);
  const current = getLocalCollection(name);
  callback(current);
  return () => {
    localListeners[name]?.delete(callback);
  };
}

export async function createRecord(name, payload) {
  const record = {
    ...payload,
    createdAt: payload.createdAt || new Date().toISOString(),
  };

  if (isFirebaseConfigured && db) {
    const ref = await addDoc(collection(db, name), record);
    return { id: ref.id, ...record };
  }

  const items = getLocalCollection(name);
  const newItem = {
    id: `${name.slice(0, 4)}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    ...record,
  };
  saveLocalCollection(name, [newItem, ...items]);
  return newItem;
}

export async function setRecordById(name, id, payload) {
  const record = {
    ...payload,
    updatedAt: new Date().toISOString(),
  };
  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, name, id), record, { merge: true });
    return { id, ...record };
  }

  const items = getLocalCollection(name);
  const exists = items.some((it) => it.id === id);
  const next = exists
    ? items.map((it) => (it.id === id ? { ...it, ...record } : it))
    : [{ id, ...record }, ...items];
  saveLocalCollection(name, next);
  return { id, ...record };
}

export async function updateRecord(name, id, updates) {
  const patch = { ...updates, updatedAt: new Date().toISOString() };
  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, name, id), patch);
    return { id, ...patch };
  }

  const items = getLocalCollection(name);
  const next = items.map((it) => (it.id === id ? { ...it, ...patch } : it));
  saveLocalCollection(name, next);
  return { id, ...patch };
}

export async function deleteRecord(name, id) {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, name, id));
    return true;
  }

  const items = getLocalCollection(name);
  saveLocalCollection(
    name,
    items.filter((it) => it.id !== id)
  );
  return true;
}

export async function logAudit(action, entityType, performedBy) {
  return createRecord('auditLogs', {
    action,
    entityType,
    performedBy: performedBy || 'System',
    timestamp: new Date().toISOString(),
  });
}

/**
 * Checks whether Demo Data is currently active (saved flag or detected demo IDs).
 */
export function isDemoDataLoaded(leads = [], customers = [], deals = [], tickets = []) {
  const flag = localStorage.getItem(DEMO_ACTIVE_KEY);
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  return [...leads, ...customers, ...deals, ...tickets].some((item) =>
    DEMO_DOC_IDS.has(item.id)
  );
}

/**
 * Backs up current custom CRM records and loads the clean Demo dataset.
 */
export async function enableDemoData(performedBy) {
  if (!isFirebaseConfigured || !db) {
    const backup = {};
    DATA_COLLECTIONS.forEach((col) => {
      backup[col] = getLocalCollection(col).filter((item) => !DEMO_DOC_IDS.has(item.id));
    });
    localStorage.setItem(CUSTOM_BACKUP_KEY, JSON.stringify(backup));
    DATA_COLLECTIONS.forEach((col) => {
      saveLocalCollection(col, DEFAULT_DATA[col]);
    });
    localStorage.setItem(DEMO_ACTIVE_KEY, 'true');
    return { demoActive: true, mode: 'local' };
  }

  const backup = {};
  const batch = writeBatch(db);

  for (const colName of DATA_COLLECTIONS) {
    const snap = await getDocs(collection(db, colName));
    backup[colName] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (!DEMO_DOC_IDS.has(docSnap.id)) {
        backup[colName].push({ id: docSnap.id, ...data });
      }
      batch.delete(doc(db, colName, docSnap.id));
    });

    for (const item of DEFAULT_DATA[colName]) {
      const { id, ...data } = item;
      batch.set(doc(db, colName, id), data);
    }
  }

  localStorage.setItem(CUSTOM_BACKUP_KEY, JSON.stringify(backup));
  await batch.commit();
  localStorage.setItem(DEMO_ACTIVE_KEY, 'true');
  await logAudit('Loaded Demo CRM dataset (custom records backed up)', 'System', performedBy);
  return { demoActive: true, mode: 'firebase' };
}

/**
 * Erases Demo records and restores the user's previously backed-up custom CRM records.
 */
export async function restoreCustomData(performedBy) {
  const rawBackup = localStorage.getItem(CUSTOM_BACKUP_KEY);
  let backup = null;
  if (rawBackup) {
    try {
      backup = JSON.parse(rawBackup);
    } catch {
      backup = null;
    }
  }

  if (!isFirebaseConfigured || !db) {
    DATA_COLLECTIONS.forEach((col) => {
      if (backup && Array.isArray(backup[col])) {
        saveLocalCollection(col, backup[col]);
      } else {
        const customOnly = getLocalCollection(col).filter((item) => !DEMO_DOC_IDS.has(item.id));
        saveLocalCollection(col, customOnly);
      }
    });
    localStorage.setItem(DEMO_ACTIVE_KEY, 'false');
    return { demoActive: false, mode: 'local' };
  }

  const batch = writeBatch(db);

  for (const colName of DATA_COLLECTIONS) {
    const snap = await getDocs(collection(db, colName));
    if (backup && Array.isArray(backup[colName])) {
      snap.forEach((docSnap) => {
        batch.delete(doc(db, colName, docSnap.id));
      });
      for (const item of backup[colName]) {
        const { id, ...data } = item;
        batch.set(doc(db, colName, id), data);
      }
    } else {
      // First-time cleanup if demo data existed before a backup was saved
      snap.forEach((docSnap) => {
        if (DEMO_DOC_IDS.has(docSnap.id)) {
          batch.delete(doc(db, colName, docSnap.id));
        }
      });
    }
  }

  await batch.commit();
  localStorage.setItem(DEMO_ACTIVE_KEY, 'false');
  await logAudit('Cleared Demo data and restored original custom CRM records', 'System', performedBy);
  return { demoActive: false, mode: 'firebase' };
}

export const seedSampleDataToFirestore = enableDemoData;