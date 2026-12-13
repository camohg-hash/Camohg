import { initializeApp } from 'firebase/app';
import {
  Auth,
  getAuth,
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  inMemoryPersistence,
  browserPopupRedirectResolver
} from 'firebase/auth';
import {
  Firestore,
  getFirestore,
  initializeFirestore,
  doc,
  getDocFromServer
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore targeting the provisioned database.
// Force HTTP long-polling in browser environments to prevent WebChannel persistent
// streams from stalling for 10s behind buffering proxies, VPNs, or sandboxed iframes.
let dbInstance: Firestore;
try {
  if (typeof window !== 'undefined') {
    dbInstance = initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        experimentalLongPollingOptions: { timeoutSeconds: 10 },
        ignoreUndefinedProperties: true
      },
      firebaseConfig.firestoreDatabaseId
    );
  } else {
    dbInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
} catch {
  // Fallback if Firestore was already initialized (e.g., module reload)
  dbInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}
export const db = dbInstance;
console.log(`Forensic Engine: Targeted datastore [${firebaseConfig.firestoreDatabaseId}] on project [${firebaseConfig.projectId}]`);

// Initialize Auth without an eager popupRedirectResolver so Firebase does not
// automatically open/ping the cross-origin __/auth/iframe on initial page load
// (which causes auth/network-request-failed in sandboxed iframes or restricted networks).
let authInstance: Auth;
try {
  authInstance = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence]
  });
} catch {
  // Fallback if Auth was already initialized (e.g., module reload)
  authInstance = getAuth(app);
}
export const auth = authInstance;

// Export resolver to be passed explicitly only when invoking signInWithPopup
export const popupRedirectResolver = browserPopupRedirectResolver;

// Guard against stray asynchronous PING_TIMEOUT rejections emitted inside
// Firebase Auth's gapi.iframes helper when cross-origin auth iframes are blocked.
if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason as { code?: string; name?: string; message?: string } | undefined;
    if (
      reason &&
      reason.code === 'auth/network-request-failed' &&
      (reason.name === 'FirebaseError' || String(reason.message || '').includes('auth/network-request-failed'))
    ) {
      event.preventDefault();
      console.warn('Forensic Engine: Firebase Auth cross-origin iframe/network request failed; continuing with local operator session.');
    }
  });
}

// Connectivity Test with fast HTTPS reachability preflight so offline or
// restricted networks do not stall Firestore's 10-second backend watchdog.
async function testConnection() {
  if (typeof window === 'undefined') return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    console.warn('Forensic Engine: Browser offline; skipping Cloud Firestore connectivity probe.');
    return;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? window.setTimeout(() => controller.abort(), 4000) : null;

  try {
    const probeUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents/test/connection?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
    const response = await fetch(probeUrl, {
      method: 'GET',
      signal: controller?.signal
    });
    if (timeoutId !== null) window.clearTimeout(timeoutId);

    // HTTP 200, 403 (rules), or 404 (doc doesn't exist yet) confirms backend reachability.
    if (response.status === 400) {
      console.warn(`Forensic Engine: Firestore configuration check returned HTTP 400 for database [${firebaseConfig.firestoreDatabaseId}].`);
      return;
    }
  } catch {
    if (timeoutId !== null) window.clearTimeout(timeoutId);
    console.warn('Forensic Engine: Cloud Firestore endpoint unreachable from this network; continuing in local operator mode.');
    return;
  }

  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline') || msg.includes('unavailable')) {
      console.warn('Forensic Engine: Cloud Firestore transport unavailable; continuing in offline/local mode until connectivity is restored.');
    }
  }
}

void testConnection();

export default app;
