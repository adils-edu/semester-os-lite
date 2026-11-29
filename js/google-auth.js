
const CLIENT_ID = "251949412245-fun28154oka1sb5a2eq50rfdf08vnamg.apps.googleusercontent.com";

const SCOPES = "https://www.googleapis.com/auth/calendar.readonly";

let tokenClient = null;
let accessToken = null;

export function initializeGoogleAuth() {
  if (!window.google?.accounts?.oauth2) {
    throw new Error("Google Identity Services is not loaded.");
  }

  tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: CLIENT_ID,
    scope: SCOPES,
    callback: () => {}
  });
}

export function connectGoogleCalendar() {
  return new Promise((resolve, reject) => {
    if (!tokenClient) {
      reject(new Error("Google authentication is not initialized."));
      return;
    }

    tokenClient.callback = response => {
      if (response.error || !response.access_token) {
        reject(new Error(response.error || "Google authorization failed."));
        return;
      }

      accessToken = response.access_token;
      resolve(response);
    };

    tokenClient.error_callback = error => {
      reject(new Error(error.message || error.type || "Google authorization failed."));
    };

    tokenClient.requestAccessToken({
      prompt: "consent"
    });
  });
}

export function disconnectGoogleCalendar() {
  if (accessToken && window.google?.accounts?.oauth2) {
    google.accounts.oauth2.revoke(accessToken, () => {});
  }

  accessToken = null;
}

export function isGoogleConnected() {
  return Boolean(accessToken);
}

export function getGoogleAccessToken() {
  return accessToken;
}
