const { google } = require('googleapis');

const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive'];

let cachedDriveClient = null;

function sanitizePrivateKey(rawKey) {
  if (!rawKey) return '';
  let key = String(rawKey).trim();
  if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) {
    key = key.slice(1, -1);
  }
  return key.replace(/\\n/g, '\n');
}

function getGoogleDriveCredentials() {
  const oauthClientId = (process.env.GOOGLE_DRIVE_CLIENT_ID || '').trim();
  const oauthClientSecret = (process.env.GOOGLE_DRIVE_CLIENT_SECRET || '').trim();
  const oauthRefreshToken = (process.env.GOOGLE_DRIVE_REFRESH_TOKEN || '').trim();
  const oauthRedirectUri =
    (process.env.GOOGLE_DRIVE_REDIRECT_URI || 'https://developers.google.com/oauthplayground').trim();

  const clientEmail = (process.env.GOOGLE_DRIVE_CLIENT_EMAIL || '').trim();
  const privateKey = sanitizePrivateKey(process.env.GOOGLE_DRIVE_PRIVATE_KEY);
  const rootFolderId = (process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID || '').trim();

  return {
    oauthClientId,
    oauthClientSecret,
    oauthRefreshToken,
    oauthRedirectUri,
    clientEmail,
    privateKey,
    rootFolderId,
  };
}

function getAuthMode() {
  const creds = getGoogleDriveCredentials();
  if (creds.oauthClientId && creds.oauthClientSecret && creds.oauthRefreshToken) {
    return 'oauth2';
  }
  if (
    creds.clientEmail &&
    creds.privateKey &&
    creds.privateKey.includes('BEGIN PRIVATE KEY') &&
    !creds.clientEmail.includes('your-service-account')
  ) {
    return 'service_account';
  }
  return 'none';
}

function isGoogleDriveConfigured() {
  return getAuthMode() !== 'none';
}

function getDriveClient() {
  if (cachedDriveClient) {
    return cachedDriveClient;
  }

  const creds = getGoogleDriveCredentials();
  const mode = getAuthMode();

  if (mode === 'oauth2') {
    const oauth2Client = new google.auth.OAuth2(
      creds.oauthClientId,
      creds.oauthClientSecret,
      creds.oauthRedirectUri
    );
    oauth2Client.setCredentials({ refresh_token: creds.oauthRefreshToken });
    cachedDriveClient = google.drive({ version: 'v3', auth: oauth2Client });
    return cachedDriveClient;
  }

  if (mode === 'service_account') {
    const auth = new google.auth.JWT({
      email: creds.clientEmail,
      key: creds.privateKey,
      scopes: DRIVE_SCOPES,
    });
    cachedDriveClient = google.drive({ version: 'v3', auth });
    return cachedDriveClient;
  }

  const err = new Error(
    'Google Drive is not configured. Set OAuth2 credentials (GOOGLE_DRIVE_CLIENT_ID, GOOGLE_DRIVE_CLIENT_SECRET, GOOGLE_DRIVE_REFRESH_TOKEN) or Service Account credentials in backend/.env.'
  );
  err.statusCode = 503;
  err.code = 'DRIVE_NOT_CONFIGURED';
  throw err;
}

function resetDriveClient() {
  cachedDriveClient = null;
}

module.exports = {
  DRIVE_SCOPES,
  getGoogleDriveCredentials,
  getAuthMode,
  isGoogleDriveConfigured,
  getDriveClient,
  resetDriveClient,
};
