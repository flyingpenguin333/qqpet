// sessionKey (from OpenClaw hooks) → userId (our internal)
const sessionToUser = new Map<string, string>();

export function setUserForSession(sessionKey: string, userId: string): void {
  sessionToUser.set(sessionKey, userId);
}

export function getUserForSession(sessionKey: string): string | undefined {
  return sessionToUser.get(sessionKey);
}

export function resolveUserId(sessionKey: string): string {
  const userId = sessionToUser.get(sessionKey);
  if (!userId) {
    console.warn(`No userId mapping for sessionKey: ${sessionKey}`);
  }
  return userId ?? sessionKey; // fallback to sessionKey itself
}
