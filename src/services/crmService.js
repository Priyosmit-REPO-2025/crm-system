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
const DEFAULT_DATA = {
  users: INITIAL_USERS,
  leads: INITIAL_LEADS,
  customers: INITIAL_CUSTOMERS,
  deals: INITIAL_DEALS,
  activities: INITIAL_ACTIVITIES,
  tickets: INITIAL_TICKETS,
  auditLogs: INITIAL_AUDIT_LOGS,
};

// Simple in-memory event bus so localStorage updates feel real-time like Firestore onSnapshot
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

  // Local Demo Mode subscription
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
 * Populates Firestore with realistic sample CRM records (leads, customers, deals,
 * activities, tickets, audit logs) so the live Firebase demo looks rich immediately.
 */
export async function seedSampleDataToFirestore(performedBy) {
  if (!isFirebaseConfigured || !db) {
    // Reset local storage demo data cleanly
    Object.keys(DEFAULT_DATA).forEach((col) => {
      if (col !== 'users') {
        saveLocalCollection(col, DEFAULT_DATA[col]);
      }
    });
    return { seeded: true, mode: 'local' };
  }

  const batch = writeBatch(db);
  const collectionsToSeed = ['leads', 'customers', 'deals', 'activities', 'tickets', 'auditLogs'];

  for (const colName of collectionsToSeed) {
    const snap = await getDocs(collection(db, colName));
    if (snap.empty) {
      for (const item of DEFAULT_DATA[colName]) {
        const { id, ...data } = item;
        batch.set(doc(db, colName, id), data);
      }
    }
  }
  await batch.commit();
  await logAudit('Seeded sample CRM dataset into Cloud Firestore', 'System', performedBy);
  return { seeded: true, mode: 'firebase' };
}
