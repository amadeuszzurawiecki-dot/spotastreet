import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signOut as firebaseSignOut 
} from 'firebase/auth';
import { 
  initializeFirestore,
  doc, 
  setDoc, 
  getDoc, 
  collection, 
  getDocs, 
  deleteDoc,
  updateDoc,
  addDoc,
  onSnapshot,
  query,
  where
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyA9C25dxaptLWTaBPRy8D7xmzpv6lv4ZMw",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "zgadulica.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "zgadulica",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "zgadulica.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "210221782427",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:210221782427:web:e5502e03b4af538bf0fd3e"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = initializeFirestore(app, {
  experimentalAutoDetectLongPolling: true,
});
export const LEGACY_USER_CREATED_AT = '2026-07-01T00:00:00.000Z';

// Exporting additional Firestore functions for use in real-time matchmaking & gameplay
export { updateDoc, addDoc, onSnapshot, query, where, collection, doc, getDocs };

export async function signInWithGoogleIdToken(idToken) {
  if (!idToken) throw new Error('Missing Google credential');
  const credential = GoogleAuthProvider.credential(idToken);
  const result = await signInWithCredential(auth, credential);
  return result.user;
}

export async function signInWithGooglePopup() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export function observeFirebaseAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function getCurrentUserClaims(forceRefresh = false) {
  if (!auth.currentUser) return {};
  const token = await auth.currentUser.getIdTokenResult(forceRefresh);
  return token.claims || {};
}

export async function refreshCurrentUserClaims() {
  if (!auth.currentUser) return {};
  const token = await auth.currentUser.getIdTokenResult(true);
  return token.claims || {};
}

async function currentUserIsAdmin() {
  const claims = await getCurrentUserClaims(false);
  if (claims.admin === true) return true;
  const refreshedClaims = await getCurrentUserClaims(true);
  return refreshedClaims.admin === true;
}

function currentUserOwnsEmail(email) {
  return !!auth.currentUser?.email
    && !!email
    && auth.currentUser.email.toLowerCase().trim() === email.toLowerCase().trim();
}

export async function logoutUser() {
  try {
    await firebaseSignOut(auth);
  } catch (e) {
    console.error('Logout error:', e);
  }
}

function resolveUserDocId(email, docId = null) {
  if (docId) return docId;
  return email.toLowerCase().replace(/[^a-z0-9]/g, '_');
}

/**
 * Sync user profile to Firestore database
 */
export async function syncUserProfile(userProfile) {
  if (!userProfile?.email) return { ok: false, error: 'missing-email' };
  if (!currentUserOwnsEmail(userProfile.email)) {
    console.warn('Firestore sync blocked: authenticated user does not own this profile.');
    return { ok: false, error: 'ownership-mismatch' };
  }
  try {
    const cleanEmail = resolveUserDocId(userProfile.email);
    const userRef = doc(db, "users", cleanEmail);
    const currentSnap = await getDoc(userRef);
    const currentData = currentSnap.exists() ? currentSnap.data() : {};
    const payload = {
      email: userProfile.email,
      name: userProfile.name,
      town: userProfile.town,
      avatarId: userProfile.avatarId,
      car: userProfile.car,
      stats: userProfile.stats || {},
      challengeAttempts: userProfile.challengeAttempts || {},
      hasCompletedProfile: userProfile.hasCompletedProfile || false,
      hasCompletedOnboarding: userProfile.hasCompletedOnboarding || false,
      hideEmail: userProfile.hideEmail || false,
      customAvatar: userProfile.customAvatar || null,
      dailyGamesPlayed: userProfile.dailyGamesPlayed || { date: '', count: 0 },
      onlineWins: userProfile.onlineWins || 0,
      onlineLosses: userProfile.onlineLosses || 0,
      onlineDraws: userProfile.onlineDraws || 0,
      mapStyle: userProfile.mapStyle || 'dark',
      createdAt: currentData.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    // Only initialize isPremium for brand-new documents so client syncs cannot overwrite admin changes
    if (!currentSnap.exists()) {
      payload.isPremium = false;
    }
    await setDoc(userRef, payload, { merge: true });
    return { ok: true, id: cleanEmail };
  } catch (e) {
    console.warn('Firestore sync note:', e.code || '', e.message);
    return { ok: false, error: e.code || e.message };
  }
}

/**
 * Ensure a newly authenticated user has a Firestore document right after login
 * so they appear in the admin panel even before completing onboarding/setup.
 */
export async function ensureCloudUserDoc(userPayload) {
  if (!userPayload?.email) return false;
  if (!currentUserOwnsEmail(userPayload.email)) return false;
  try {
    const cleanEmail = resolveUserDocId(userPayload.email);
    const userRef = doc(db, "users", cleanEmail);
    const currentSnap = await getDoc(userRef);
    if (currentSnap.exists()) return true;

    const initialName = userPayload.name ? userPayload.name.split(' ')[0] : 'Gracz';
    const now = new Date().toISOString();
    await setDoc(userRef, {
      email: userPayload.email,
      name: initialName,
      town: 'Legnica',
      avatarId: '3ddd-1',
      stats: {
        'where-is-street': { wins: 0, losses: 0 },
        'where-is-place': { wins: 0, losses: 0 },
        'what-street': { wins: 0, losses: 0 },
      },
      challengeAttempts: {},
      hasCompletedProfile: false,
      hasCompletedOnboarding: false,
      hideEmail: false,
      isPremium: false,
      customAvatar: null,
      dailyGamesPlayed: { date: '', count: 0 },
      onlineWins: 0,
      onlineLosses: 0,
      onlineDraws: 0,
      mapStyle: 'dark',
      createdAt: now,
      updatedAt: now,
    }, { merge: true });
    return true;
  } catch (e) {
    console.warn('Firestore ensureCloudUserDoc error:', e.code || '', e.message);
    return false;
  }
}

/**
 * Fetch a single user profile from Firestore
 */
export async function fetchUserProfile(email) {
  if (!email) return null;
  try {
    const cleanEmail = email.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const docSnap = await withRetry(() => getDoc(doc(db, "users", cleanEmail)));
    if (docSnap.exists()) {
      return docSnap.data();
    }
  } catch (e) {
    console.warn('Firestore fetchUserProfile error:', e.message);
  }
  return null;
}

/**
 * Add / Save a Daily Challenge in Firestore
 */
export async function saveDailyChallenge(challenge) {
  try {
    if (!(await currentUserIsAdmin())) return false;
    // challenge: { id, title, description, icon, rounds, timeLimit, gameMode, streets, date }
    await setDoc(doc(db, "challenges", challenge.id), challenge);
    return true;
  } catch (e) {
    console.error('Firestore saveDailyChallenge error:', e);
    return false;
  }
}

function withTimeout(promise, timeoutMs = 5000) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('Firestore timeout')), timeoutMs))
  ]);
}

async function withRetry(operation, retries = 3, delayMs = 300, timeoutMs = 5000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const currentTimeout = timeoutMs + (attempt - 1) * 1500;
      return await withTimeout(operation(), currentTimeout);
    } catch (error) {
      console.warn(`Firestore attempt ${attempt} failed:`, error.code || '', error.message);
      if (
        error?.code === 'permission-denied'
        || error?.code === 'unauthenticated'
        || attempt === retries
      ) {
        throw error;
      }
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }
}

/**
 * Fetch all Daily Challenges from Firestore
 */
export async function fetchDailyChallenges() {
  try {
    const querySnapshot = await withRetry(() => getDocs(collection(db, "challenges")));
    const challenges = [];
    querySnapshot.forEach((docSnap) => {
      challenges.push(docSnap.data());
    });
    return challenges;
  } catch (e) {
    console.warn('Firestore fetchDailyChallenges error/timeout after retries:', e.message);
    return null;
  }
}

/**
 * Fetch all global user profiles registered across all devices (with error details)
 */
export async function fetchAllCloudProfilesDetailed() {
  try {
    const querySnapshot = await withRetry(() => getDocs(collection(db, "users")));
    const users = [];
    const canBackfillCreatedAt = await currentUserIsAdmin();
    const backfillWrites = [];
    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data();
      const userData = {
        ...data,
        docId: docSnap.id,
        createdAt: data.createdAt || LEGACY_USER_CREATED_AT,
      };
      if (!data.createdAt && canBackfillCreatedAt) {
        backfillWrites.push(setDoc(doc(db, "users", docSnap.id), {
          createdAt: LEGACY_USER_CREATED_AT
        }, { merge: true }));
      }
      users.push(userData);
    });
    if (backfillWrites.length > 0) {
      await Promise.allSettled(backfillWrites);
    }
    return { ok: true, users };
  } catch (e) {
    console.warn('Firestore fetchAllCloudProfiles error/timeout after retries:', e.code || '', e.message);
    return { ok: false, code: e.code || 'unknown', message: e.message || 'Nieznany błąd Firestore.' };
  }
}

/**
 * Fetch all global user profiles registered across all devices
 */
export async function fetchAllCloudProfiles() {
  const result = await fetchAllCloudProfilesDetailed();
  return result.ok ? result.users : null;
}

export async function fetchAdminDashboardMetrics() {
  try {
    if (!(await currentUserIsAdmin())) return { completedMatches: 0 };
    const querySnapshot = await withRetry(() => getDocs(collection(db, "matches")));
    let completedMatches = 0;
    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data();
      if (data.status === 'finished' || data.status === 'completed') {
        completedMatches += 1;
      }
    });
    return { completedMatches };
  } catch (e) {
    console.warn('Firestore fetchAdminDashboardMetrics error:', e.message);
    return { completedMatches: 0 };
  }
}

/**
 * Delete a user profile from Firestore
 */
export async function deleteUserProfile(email, docId = null) {
  if (!email && !docId) return false;
  try {
    if (!currentUserOwnsEmail(email) && !(await currentUserIsAdmin())) return false;
    const targetDocId = resolveUserDocId(email, docId);
    await deleteDoc(doc(db, "users", targetDocId));
    return true;
  } catch (e) {
    console.warn('Firestore delete note:', e.code || '', e.message);
    return false;
  }
}

/**
 * Update a user's avatar in Firestore
 */
export async function updateUserAvatar(email, avatarId) {
  if (!email || !avatarId) return false;
  try {
    if (!currentUserOwnsEmail(email)) return false;
    const cleanEmail = email.toLowerCase().replace(/[^a-z0-9]/g, '_');
    await setDoc(doc(db, "users", cleanEmail), {
      avatarId: avatarId,
      updatedAt: new Date().toISOString()
    }, { merge: true });
    return true;
  } catch (e) {
    console.warn('Firestore updateUserAvatar error:', e.message);
    return false;
  }
}

/**
 * Update arbitrary editable profile fields from the admin panel (with error details)
 */
export async function updateUserProfileByEmailDetailed(email, fields, docId = null) {
  if ((!email && !docId) || !fields || typeof fields !== 'object') {
    return { ok: false, code: 'invalid-input', message: 'Brak emaila lub danych profilu.' };
  }
  if (!auth.currentUser) {
    return { ok: false, code: 'unauthenticated', message: 'Brak aktywnej sesji Firebase Auth.' };
  }
  try {
    if (!(await currentUserIsAdmin())) {
      return { ok: false, code: 'not-admin', message: 'Konto nie ma claim admin=true w tokenie.' };
    }
    const targetDocId = resolveUserDocId(email, docId);
    await setDoc(doc(db, "users", targetDocId), {
      ...fields,
      updatedAt: new Date().toISOString()
    }, { merge: true });
    return { ok: true, id: targetDocId };
  } catch (e) {
    console.warn('Firestore updateUserProfileByEmail error:', e.code || '', e.message);
    return { ok: false, code: e.code || 'unknown', message: e.message || 'Nieznany błąd Firestore.' };
  }
}

/**
 * Update arbitrary editable profile fields from the admin panel
 */
export async function updateUserProfileByEmail(email, fields, docId = null) {
  const result = await updateUserProfileByEmailDetailed(email, fields, docId);
  return result.ok;
}

/**
 * Reset one or all challenge attempts for a user
 */
export async function resetUserChallengeAttempt(email, challengeId = null, docId = null) {
  if (!email && !docId) return false;
  try {
    if (!(await currentUserIsAdmin())) return false;
    const targetDocId = resolveUserDocId(email, docId);
    const userRef = doc(db, "users", targetDocId);
    if (challengeId) {
      const snap = await getDoc(userRef);
      const currentAttempts = snap.exists() ? (snap.data().challengeAttempts || {}) : {};
      const nextAttempts = { ...currentAttempts };
      delete nextAttempts[challengeId];
      await setDoc(userRef, {
        challengeAttempts: nextAttempts,
        updatedAt: new Date().toISOString()
      }, { merge: true });
    } else {
      await setDoc(userRef, {
        challengeAttempts: {},
        updatedAt: new Date().toISOString()
      }, { merge: true });
    }
    return true;
  } catch (e) {
    console.warn('Firestore resetUserChallengeAttempt error:', e.code || '', e.message);
    return false;
  }
}

/**
 * Update a user's Premium status in Firestore
 */
export async function updateUserPremiumStatus(email, isPremium, docId = null) {
  if (!email && !docId) return false;
  try {
    if (!(await currentUserIsAdmin())) return false;
    const targetDocId = resolveUserDocId(email, docId);
    await setDoc(doc(db, "users", targetDocId), {
      isPremium: isPremium,
      updatedAt: new Date().toISOString()
    }, { merge: true });
    return true;
  } catch (e) {
    console.warn('Firestore updateUserPremiumStatus error:', e.code || '', e.message);
    return false;
  }
}

/**
 * Delete a Daily Challenge from Firestore
 */
export async function deleteDailyChallenge(challengeId) {
  if (!challengeId) return false;
  try {
    if (!(await currentUserIsAdmin())) return false;
    await deleteDoc(doc(db, "challenges", challengeId));
    return true;
  } catch (e) {
    console.error('Firestore deleteDailyChallenge error:', e);
    return false;
  }
}

export async function fetchAppSettings() {
  try {
    const docSnap = await withRetry(() => getDoc(doc(db, "settings", "app")));
    return docSnap.exists() ? docSnap.data() : null;
  } catch (e) {
    console.warn('Firestore fetchAppSettings error:', e.message);
    return null;
  }
}

export async function saveAppSettings(settings) {
  if (!settings || typeof settings !== 'object') return false;
  try {
    if (!(await currentUserIsAdmin())) return false;
    await setDoc(doc(db, "settings", "app"), {
      ...settings,
      updatedAt: new Date().toISOString()
    }, { merge: true });
    return true;
  } catch (e) {
    console.warn('Firestore saveAppSettings error:', e.message);
    return false;
  }
}
