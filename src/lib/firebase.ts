import { initializeApp } from "firebase/app";
import {
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  inMemoryPersistence,
  GoogleAuthProvider,
  signInWithPopup,
  browserPopupRedirectResolver,
  signOut,
  onAuthStateChanged,
  type User,
} from "firebase/auth";
import {
  initializeFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  serverTimestamp,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";

export const app = initializeApp(firebaseConfig);

// Avoid eager popupRedirectResolver initialization to prevent background
// auth/network-request-failed errors in restricted/iframe environments.
export const auth = initializeAuth(app, {
  persistence: [
    indexedDBLocalPersistence,
    browserLocalPersistence,
    inMemoryPersistence,
  ],
});

// Use long-polling transport for resilient Firestore connectivity in iframe/proxied networks.
export const db = initializeFirestore(
  app,
  {
    experimentalForceLongPolling: true,
    experimentalLongPollingOptions: { timeoutSeconds: 10 },
    ignoreUndefinedProperties: true,
  },
  firebaseConfig.firestoreDatabaseId
);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

if (typeof window !== "undefined") {
  window.addEventListener("unhandledrejection", (event) => {
    const code = (event.reason as { code?: string } | null)?.code;
    const msg = String((event.reason as { message?: string } | null)?.message || "");
    if (
      code === "auth/network-request-failed" ||
      msg.includes("auth/network-request-failed")
    ) {
      event.preventDefault();
      console.warn("[Firebase Auth] Suppressed transient network-request-failed rejection.");
    }
  });
}

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.warn("[Firestore Operation Diagnostic]", JSON.stringify(errInfo));
  return errInfo;
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function syncUserProfile(user: User): Promise<void> {
  if (!user.uid || !user.email) return;
  const userRef = doc(db, "users", user.uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName || user.email.split("@")[0] || "SOC Operator",
        role: "analyst",
        clearance: 3,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        userRef,
        {
          displayName: user.displayName || snap.data()?.displayName || "SOC Operator",
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function persistAuditLogToFirestore(entry: {
  id: string;
  event: string;
  severity: "INFO" | "WARNING" | "CRITICAL";
  details: string;
  source?: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const cleanId = entry.id.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
  const path = `audit_logs/${cleanId}`;
  try {
    await setDoc(doc(db, "audit_logs", cleanId), {
      id: cleanId,
      ownerId: user.uid,
      event: entry.event.slice(0, 200),
      severity: entry.severity,
      details: entry.details.slice(0, 2000),
      source: (entry.source || "PLATFORM").slice(0, 80),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function persistTransactionToFirestore(tx: {
  id: string;
  userId: string;
  activityType: "transaction" | "login";
  amount: number;
  merchant: string;
  merchantType?: string;
  location?: string;
  type?: string;
  timestamp: number;
  card?: string;
  score: number;
  status: "approved" | "flagged" | "blocked";
  annotation?: string;
  annotationNotes?: string;
  ipAddress?: string;
  device?: string;
  os?: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const cleanId = tx.id.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
  const path = `transactions/${cleanId}`;
  try {
    const ref = doc(db, "transactions", cleanId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: cleanId,
        ownerId: user.uid,
        userId: tx.userId.slice(0, 128),
        activityType: tx.activityType,
        amount: Math.max(0, Number(tx.amount) || 0),
        merchant: tx.merchant.slice(0, 200),
        merchantType: (tx.merchantType || "General").slice(0, 80),
        location: (tx.location || "Unknown").slice(0, 160),
        type: (tx.type || "e-Commerce").slice(0, 80),
        timestamp: tx.timestamp,
        card: (tx.card || "N/A").slice(0, 64),
        score: Math.min(100, Math.max(0, Number(tx.score) || 0)),
        status: tx.status,
        ...(tx.annotation ? { annotation: tx.annotation.slice(0, 64) } : {}),
        ...(tx.annotationNotes ? { annotationNotes: tx.annotationNotes.slice(0, 4000) } : {}),
        ipAddress: (tx.ipAddress || "0.0.0.0").slice(0, 64),
        device: (tx.device || "Unknown").slice(0, 120),
        os: (tx.os || "Unknown").slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          status: tx.status,
          ...(tx.annotation ? { annotation: tx.annotation.slice(0, 64) } : {}),
          ...(tx.annotationNotes !== undefined
            ? { annotationNotes: tx.annotationNotes.slice(0, 4000) }
            : {}),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchOperatorTransactions(): Promise<Record<string, unknown>[]> {
  const user = auth.currentUser;
  if (!user) return [];
  try {
    const q = query(
      collection(db, "transactions"),
      where("ownerId", "==", user.uid),
      orderBy("timestamp", "desc"),
      limit(50)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => d.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "transactions");
    return [];
  }
}

export async function testConnection(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    await fetch(
      `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents`,
      { method: "HEAD", mode: "no-cors", signal: controller.signal }
    );
    clearTimeout(timer);
    await getDocFromServer(doc(db, "_health", "ping"));
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.toLowerCase().includes("offline") || message.includes("AbortError")) {
      console.warn("[Firebase] Firestore backend unreachable; operating in resilient offline cache mode.");
      return false;
    }
    // Permission denied on _health/ping still proves the backend responded normally!
    return true;
  }
}

export { onAuthStateChanged };
export type { User };
