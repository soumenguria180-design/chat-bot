import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError } from '../lib/firebase';
import {
  clampAbout,
  clampDisplayName,
  isValidUsernameFormat,
  normalizeUsername,
  usernameToSyntheticEmail,
} from '../lib/validation';
import { OperationType, type UserProfile } from '../types/chat';

async function isUsernameAvailable(username: string): Promise<boolean> {
  const path = `usernames/${username}`;
  try {
    const snap = await getDoc(doc(db, 'usernames', username));
    return !snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function signUpWithUsername(
  displayName: string,
  rawUsername: string,
  password: string
): Promise<void> {
  const cleanName = clampDisplayName(displayName);
  const cleanUsername = normalizeUsername(rawUsername);

  if (!cleanName) {
    throw new Error('Please enter your name.');
  }
  if (!isValidUsernameFormat(cleanUsername)) {
    throw new Error(
      'Username must be 3–24 characters using only lowercase letters, numbers, and underscores.'
    );
  }
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const syntheticEmail = usernameToSyntheticEmail(cleanUsername);
  const cred = await createUserWithEmailAndPassword(auth, syntheticEmail, password);

  // Verify username is not already claimed (e.g., by a Google user)
  const available = await isUsernameAvailable(cleanUsername);
  if (!available) {
    try {
      await cred.user.delete();
    } catch {
      await signOut(auth);
    }
    throw new Error('That username is already taken. Please pick a different one.');
  }

  await updateProfile(cred.user, { displayName: cleanName });

  const batch = writeBatch(db);
  const now = serverTimestamp();

  batch.set(doc(db, 'usernames', cleanUsername), {
    uid: cred.user.uid,
    username: cleanUsername,
    createdAt: now,
  });

  batch.set(doc(db, 'users', cred.user.uid), {
    uid: cred.user.uid,
    username: cleanUsername,
    displayName: cleanName,
    displayNameLower: cleanName.toLowerCase(),
    photoURL: '',
    about: 'Hey there! I am using Barta.',
    isOnline: true,
    lastSeen: now,
    createdAt: now,
    updatedAt: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${cred.user.uid}`);
  }
}

export async function signInWithUsername(
  identifier: string,
  password: string
): Promise<void> {
  const trimmed = identifier.trim();
  if (!trimmed || !password) {
    throw new Error('Please enter both username and password.');
  }
  const email = trimmed.includes('@')
    ? trimmed.toLowerCase()
    : usernameToSyntheticEmail(trimmed);

  await signInWithEmailAndPassword(auth, email, password);
}

async function generateUniqueUsername(base: string): Promise<string> {
  let clean = normalizeUsername(base).slice(0, 18);
  if (clean.length < 3) {
    clean = `user_${clean}`.slice(0, 18);
    if (clean.length < 3) clean = 'barta_user';
  }

  if (await isUsernameAvailable(clean)) {
    return clean;
  }

  for (let i = 0; i < 6; i++) {
    const suffix = Math.floor(1000 + Math.random() * 9000).toString();
    const candidate = `${clean.slice(0, 19)}_${suffix}`;
    if (await isUsernameAvailable(candidate)) {
      return candidate;
    }
  }
  return `user_${Date.now().toString(36).slice(-8)}`;
}

export async function signInWithGoogle(): Promise<void> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  const user = cred.user;

  const userRef = doc(db, 'users', user.uid);
  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
  }

  if (!snap.exists()) {
    const rawName = user.displayName || user.email?.split('@')[0] || 'Barta User';
    const cleanName = clampDisplayName(rawName) || 'Barta User';
    const baseHandle = user.email?.split('@')[0] || cleanName;
    const uniqueUsername = await generateUniqueUsername(baseHandle);
    const photo = (user.photoURL || '').slice(0, 500);

    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(doc(db, 'usernames', uniqueUsername), {
      uid: user.uid,
      username: uniqueUsername,
      createdAt: now,
    });

    batch.set(userRef, {
      uid: user.uid,
      username: uniqueUsername,
      displayName: cleanName,
      displayNameLower: cleanName.toLowerCase(),
      photoURL: photo,
      about: 'Hey there! I am using Barta.',
      isOnline: true,
      lastSeen: now,
      createdAt: now,
      updatedAt: now,
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  } else {
    try {
      await updateDoc(userRef, {
        isOnline: true,
        lastSeen: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
  }
}

export async function logoutUser(uid?: string): Promise<void> {
  if (uid) {
    try {
      await updateDoc(doc(db, 'users', uid), {
        isOnline: false,
        lastSeen: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Best-effort offline status update before signing out
    }
  }
  await signOut(auth);
}

export async function updatePresence(uid: string, isOnline: boolean): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  try {
    await updateDoc(doc(db, 'users', uid), {
      isOnline,
      lastSeen: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal background presence heartbeat
  }
}

export async function updateUserProfileDetails(
  profile: UserProfile,
  updates: { displayName: string; username: string; about: string }
): Promise<void> {
  const cleanName = clampDisplayName(updates.displayName);
  const cleanAbout = clampAbout(updates.about);
  const newUsername = normalizeUsername(updates.username);

  if (!cleanName) {
    throw new Error('Display name cannot be empty.');
  }
  if (!isValidUsernameFormat(newUsername)) {
    throw new Error(
      'Username must be 3–24 characters using lowercase letters, numbers, and underscores.'
    );
  }

  const batch = writeBatch(db);
  const now = serverTimestamp();

  if (newUsername !== profile.username) {
    const available = await isUsernameAvailable(newUsername);
    if (!available) {
      throw new Error('That username is already taken.');
    }
    batch.delete(doc(db, 'usernames', profile.username));
    batch.set(doc(db, 'usernames', newUsername), {
      uid: profile.uid,
      username: newUsername,
      createdAt: now,
    });
  }

  batch.update(doc(db, 'users', profile.uid), {
    displayName: cleanName,
    displayNameLower: cleanName.toLowerCase(),
    username: newUsername,
    about: cleanAbout,
    updatedAt: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${profile.uid}`);
  }
}
