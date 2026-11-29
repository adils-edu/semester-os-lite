/*
Student Names: Nuraiym Mukhambetova, Adil Seisagatov
Student IDs: 240116068, 240116058
Course: PED 379 — Web Programming
Section: [TO BE CONFIRMED]
Assignment: Midterm 2 Project
*/
/*
Student Names: Nuraiym Mukhambetova, Adil Seisagatov
Student IDs: 240116068, 240116058
Course: PED 379 — Web Programming
Section: [TO BE CONFIRMED]
Assignment: Midterm 2 Project
*/

const CLIENT_ID = "251949412245-fun28154oka1sb5a2eq50rfdf08vnamg.apps.googleusercontent.com";

const SCOPES = "https://www.googleapis.com/auth/calendar.readonly";

let tokenClient = null;
let accessToken = null;
let accessExpiresAt = 0;
let writeAccessToken = null;
let writeExpiresAt = 0;
let writeRequest = null;
let session = 0;

function grantsScope(response, scope) {
  return typeof response.scope === "string" && response.scope.split(/\s+/).includes(scope);
}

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

    const requestSession = ++session;
    tokenClient.callback = response => {
      if (response.error || !response.access_token) {
        reject(new Error(response.error || "Google authorization failed."));
        return;
      }

      if (requestSession !== session || !grantsScope(response, SCOPES)) {
        reject(new Error("Google Calendar read permission was not granted or the request was cancelled."));
        return;
      }
      accessToken = response.access_token;

      accessExpiresAt = Date.now() + Number(response.expires_in || 3600) * 1000;
      writeAccessToken = null;
      writeExpiresAt = 0;
      resolve(response);
    };

    tokenClient.error_callback = error => {
      reject(new Error(error.message || error.type || "Google authorization failed."));
    };

    tokenClient.requestAccessToken({ prompt: "" });
  });
}

export function disconnectGoogleCalendar({ revoke = true } = {}) {
  session++;
  if (revoke && accessToken && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(accessToken, () => {});
  }

  if (revoke && writeAccessToken && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(writeAccessToken, () => {});
  }

  accessToken = null;
  accessExpiresAt = 0;
  writeAccessToken = null;
  writeExpiresAt = 0;
}

export function invalidateGoogleToken(token, write = false) {
  if (!token) return;
  if (write) {
    if (token !== writeAccessToken) return;
    writeAccessToken = null;
    writeExpiresAt = 0;
  } else {
    if (token !== accessToken) return;
    session++;
    accessToken = null;
    accessExpiresAt = 0;
    writeAccessToken = null;
    writeExpiresAt = 0;
    globalThis.document?.dispatchEvent(new Event("semester-google-disconnected"));
  }
  globalThis.document?.dispatchEvent(new Event("semester-google-expired"));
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
    isGoogleConnected() && writeAccessToken &&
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

  if (writeRequest) return writeRequest;

  const requestSession = session;
  const scope = "https://www.googleapis.com/auth/calendar.events";
  writeRequest = new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope,
      callback: response => {
        if (response.error || !response.access_token) {
          reject(new Error(
            response.error || "Google authorization failed."
          ));
          return;
        }

        if (requestSession !== session || !isGoogleConnected() || !grantsScope(response, scope)) {
          reject(new Error("Google Calendar write permission was not granted or the session expired."));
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

    client.requestAccessToken({ prompt: "" });
  }).finally(() => {
    writeRequest = null;
  });

  return writeRequest;
}
