export async function getGoogleToken(interactive: boolean): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      chrome.identity.getAuthToken({ interactive }, (result) => {
        if (chrome.runtime.lastError) {
          console.error('[Google OAuth]', chrome.runtime.lastError.message)
          resolve(null)
        } else {
          const token = typeof result === 'string' ? result : result?.token
          resolve(token ?? null)
        }
      })
    } catch (err) {
      console.error('[Google OAuth] getAuthToken threw:', err)
      resolve(null)
    }
  })
}

export async function revokeGoogleToken(): Promise<void> {
  return new Promise((resolve) => {
    try {
      chrome.identity.getAuthToken({ interactive: false }, (result) => {
        const token = typeof result === 'string' ? result : result?.token
        if (!token) { resolve(); return }
        chrome.identity.removeCachedAuthToken({ token }, () => {
          fetch(`https://oauth2.googleapis.com/revoke?token=${token}`, { method: 'POST' }).catch(() => {})
          resolve()
        })
      })
    } catch (err) {
      console.error('[Google OAuth] revoke threw:', err)
      resolve()
    }
  })
}
