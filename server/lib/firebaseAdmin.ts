import fs from 'node:fs';
import path from 'node:path';
import { type App, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { type DecodedIdToken, getAuth } from 'firebase-admin/auth';
import { logEvent } from './logger.ts';

export interface FirebaseAppletConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
  storageBucket: string;
  messagingSenderId: string;
  measurementId?: string;
  oAuthClientId?: string;
}

let cachedConfig: FirebaseAppletConfig | null = null;
let adminApp: App | null = null;

export function loadFirebaseAppletConfig(): FirebaseAppletConfig | null {
  if (cachedConfig) return cachedConfig;
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) {
    return null;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseAppletConfig;
    if (parsed && parsed.projectId) {
      cachedConfig = parsed;
      return parsed;
    }
  } catch (error) {
    logEvent('ERROR', 'firebaseAdmin', 'Failed to parse firebase-applet-config.json', {
      error: error instanceof Error ? error.message : String(error),
    });
  }
  return null;
}

/**
 * Initializes Firebase Admin SDK using projectId from firebase-applet-config.json.
 * Note: ID token verification via verifyIdToken(token) works on ANY Firebase project
 * without requiring service account IAM credentials.
 */
export function getFirebaseAdminApp(): App | null {
  if (adminApp) return adminApp;
  const config = loadFirebaseAppletConfig();
  if (!config?.projectId) return null;

  try {
    adminApp = getApps().length
      ? getApp()
      : initializeApp({
          projectId: config.projectId,
          storageBucket: config.storageBucket || undefined,
        });
    return adminApp;
  } catch (error) {
    logEvent('ERROR', 'firebaseAdmin', 'Failed to initialize firebase-admin app', {
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

export async function verifyFirebaseIdToken(idToken: string): Promise<DecodedIdToken> {
  const app = getFirebaseAdminApp();
  if (!app) {
    throw new Error('Firebase project configuration is not initialized on the server.');
  }
  // Do NOT pass checkRevoked: true so verification works cleanly on Starter Tier & Cloud Run
  return getAuth(app).verifyIdToken(idToken);
}

export function getFirebaseConnectionSummary() {
  const config = loadFirebaseAppletConfig();
  const hasAdc = Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.K_SERVICE);
  return {
    configured: Boolean(config?.projectId),
    projectId: config?.projectId ?? null,
    authDomain: config?.authDomain ?? null,
    firestoreDatabaseId: config?.firestoreDatabaseId ?? null,
    storageBucket: config?.storageBucket ?? null,
    serverIamAvailable: hasAdc,
    tokenVerificationReady: Boolean(config?.projectId && getFirebaseAdminApp()),
  };
}
