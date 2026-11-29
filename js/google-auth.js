
const CLIENT_ID = "251949412245-fun28154oka1sb5a2eq50rfdf08vnamg.apps.googleusercontent.com";

const SCOPES = "https://www.googleapis.com/auth/calendar.readonly";

let tokenClient = null;
let accessToken = null;
let accessExpiresAt = 0;
let writeAccessToken = null;
let writeExpiresAt = 0;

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

    accessExpiresAt = Date.now() + Number(response.expires_in || 3600) * 1000;

    resolve(response);
    };

    tokenClient.error_callback = error => {
      reject(new Error(error.message || error.type || "Google authorization failed."));
    };

    tokenClient.requestAccessToken({
  prompt: ""
});
  });
}

export function disconnectGoogleCalendar() {
  if (accessToken && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(accessToken, () => {});
  }

  if (writeAccessToken && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(writeAccessToken, () => {});
  }

  accessToken = null;
accessExpiresAt = 0;
writeAccessToken = null;
writeExpiresAt = 0;
}

export function isGoogleConnected() {
  return Boolean(accessToken) &&
    Date.now() < accessExpiresAt - 60000;
}

export function getGoogleAccessToken() {
  return isGoogleConnected()
    ? accessToken
    : null;
}


export function getGoogleWriteAccessToken() {
  if (
    writeAccessToken &&
    Date.now() < writeExpiresAt - 60000
  ) {
    return writeAccessToken;
  }

  return null;
}

export function requestGoogleWriteAccess() {
  if (!isGoogleConnected()) {
    return Promise.reject(
      new Error("Connect Google Calendar first.")
    );
  }

  const existingToken = getGoogleWriteAccessToken();

  if (existingToken) {
    return Promise.resolve(existingToken);
  }

  if (!window.google?.accounts?.oauth2) {
    return Promise.reject(
      new Error("Google Identity Services is not available.")
    );
  }

  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: "https://www.googleapis.com/auth/calendar.events",
      callback: response => {
        if (response.error || !response.access_token) {
          reject(new Error(
            response.error || "Google authorization failed."
          ));
          return;
        }

        writeAccessToken = response.access_token;
        writeExpiresAt =
          Date.now() + Number(response.expires_in || 3600) * 1000;

        resolve(writeAccessToken);
      },
      error_callback: error => {
        reject(new Error(
          error.message || error.type || "Google authorization failed."
        ));
      }
    });

    client.requestAccessToken({
      prompt: ""
    });
  });
}
