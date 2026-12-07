const {
  initializeApp,
  getApps,
  getApp,
  cert,
  applicationDefault,
} = require('firebase-admin/app');
const { getAuth: getFirebaseAuth } = require('firebase-admin/auth');

function initFirebaseAdmin() {
  if (getApps().length > 0) {
    return getApp();
  }

  // Option 1: Full service account JSON string in env
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    return initializeApp({
      credential: cert(serviceAccount),
    });
  }

  // Option 2: Individual service account fields in env
  if (
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  ) {
    return initializeApp({
      credential: cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      }),
    });
  }

  // Option 3: GOOGLE_APPLICATION_CREDENTIALS or default ADC
  return initializeApp({
    credential: applicationDefault(),
    projectId: process.env.FIREBASE_PROJECT_ID,
  });
}

let firebaseApp = null;
try {
  firebaseApp = initFirebaseAdmin();
} catch (err) {
  console.warn(
    'Firebase Admin SDK not initialized (missing credentials). Auth verification will fail until configured:',
    err.message
  );
}

const getAuth = () => {
  if (!firebaseApp) {
    firebaseApp = initFirebaseAdmin();
  }
  return getFirebaseAuth(firebaseApp);
};

module.exports = { getAuth };
