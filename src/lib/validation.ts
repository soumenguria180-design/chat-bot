// Constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;
export const ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export const MAX_USERNAME_LENGTH = 24;
export const MIN_USERNAME_LENGTH = 3;
export const MAX_DISPLAY_NAME_LENGTH = 50;
export const MAX_ABOUT_LENGTH = 120;
export const MAX_MESSAGE_LENGTH = 4000;
export const MAX_LAST_MESSAGE_LENGTH = 300;
export const MAX_ATTACHMENT_DATAURL_LENGTH = 450000;

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '');
}

export function isValidUsernameFormat(username: string): boolean {
  return USERNAME_REGEX.test(username);
}

export function usernameToSyntheticEmail(username: string): string {
  return `${normalizeUsername(username)}@users.barta.app`;
}

export function getChatId(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}__${uidB}` : `${uidB}__${uidA}`;
}

export function clampDisplayName(name: string): string {
  return name.trim().slice(0, MAX_DISPLAY_NAME_LENGTH);
}

export function clampAbout(about: string): string {
  return about.trim().slice(0, MAX_ABOUT_LENGTH);
}

export function clampLastMessagePreview(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.slice(0, MAX_LAST_MESSAGE_LENGTH);
}
