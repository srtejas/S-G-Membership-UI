import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  User,
} from 'firebase/auth';
import defaultFirebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'] as const;

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || defaultFirebaseConfig.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || defaultFirebaseConfig.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || defaultFirebaseConfig.projectId,
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || defaultFirebaseConfig.storageBucket,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || defaultFirebaseConfig.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || defaultFirebaseConfig.appId,
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const persistenceReady = setPersistence(auth, browserLocalPersistence).catch(() => undefined);

let isSigningIn = false;
// Strictly in-memory token cache (never persisted to localStorage/sessionStorage).
let cachedAccessToken: string | null = null;
let cachedTokenExpiresAt = 0;

function buildGoogleProvider(options?: {
  selectAccount?: boolean;
  loginHint?: string | null;
}): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of SCOPES) {
    provider.addScope(scope);
  }
  const params: Record<string, string> = {};
  if (options?.selectAccount) {
    params.prompt = 'select_account';
  }
  if (options?.loginHint && options.loginHint.includes('@') && !options?.selectAccount) {
    params.login_hint = options.loginHint.trim();
  }
  if (Object.keys(params).length > 0) {
    provider.setCustomParameters(params);
  }
  return provider;
}

export function initAuth(
  onAuthSuccess: (user: User, token: string) => void,
  onNeedsAuth: (user: User | null) => void
) {
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      if (cachedAccessToken && Date.now() < cachedTokenExpiresAt - 60_000) {
        onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        cachedTokenExpiresAt = 0;
        onNeedsAuth(user);
      }
    } else {
      cachedAccessToken = null;
      cachedTokenExpiresAt = 0;
      onNeedsAuth(null);
    }
  });
}

// Must be called from a direct user button click to avoid browser popup blocking.
export async function googleSignIn(options?: {
  selectAccount?: boolean;
}): Promise<{ user: User; accessToken: string } | null> {
  isSigningIn = true;
  try {
    await persistenceReady;
    const provider = buildGoogleProvider({
      selectAccount: options?.selectAccount,
      loginHint: options?.selectAccount ? null : auth.currentUser?.email,
    });
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google did not return a spreadsheet access token. Please try again.');
    }
    cachedAccessToken = credential.accessToken;
    cachedTokenExpiresAt = Date.now() + 55 * 60 * 1000;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (err) {
    const code = (err as { code?: string } | null)?.code ?? '';
    const message = err instanceof Error ? err.message : String(err ?? '');
    if (code === 'auth/unauthorized-domain') {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      throw new Error(
        `Domain "${host}" is not authorized in Firebase Authentication yet. Add "${host}" in Firebase Console (project ${firebaseConfig.projectId}) → Authentication → Settings → Authorized domains.`
      );
    }
    if (code === 'auth/popup-blocked') {
      throw new Error(
        'Sign-in popup was blocked by your browser. Allow popups for this site and click Sign in with Google again.'
      );
    }
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/argument-error' ||
      message.toLowerCase().includes('invalid argument')
    ) {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      throw new Error(
        `Google sign-in returned an invalid argument error (${code || 'INVALID_ARGUMENT'}). Check that "${host}" is added under Firebase Authorized Domains and Google Cloud OAuth Authorized JavaScript Origins, and verify the account is allowed on the OAuth consent screen (project ${firebaseConfig.projectId}).`
      );
    }
    throw err;
  } finally {
    isSigningIn = false;
  }
}

export function getAccessToken(): string | null {
  if (cachedAccessToken && Date.now() < cachedTokenExpiresAt - 60_000) {
    return cachedAccessToken;
  }
  return null;
}

export function clearAccessToken(): void {
  cachedAccessToken = null;
  cachedTokenExpiresAt = 0;
}

export async function logout(): Promise<void> {
  cachedAccessToken = null;
  cachedTokenExpiresAt = 0;
  await auth.signOut();
}
