import React, { useState } from 'react';
import { ArrowLeft, Bell, BellOff, Check, LogOut } from 'lucide-react';
import {
  isValidUsernameFormat,
  MAX_ABOUT_LENGTH,
  MAX_DISPLAY_NAME_LENGTH,
  normalizeUsername,
} from '../lib/validation';
import { logoutUser, updateUserProfileDetails } from '../services/authService';
import type { UserProfile } from '../types/chat';
import { Avatar } from './Avatar';
import { PWAInstallButton } from './PWAInstallButton';

interface ProfileModalProps {
  profile: UserProfile;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  profile,
  soundEnabled,
  onToggleSound,
  onClose,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username);
  const [about, setAbout] = useState(profile.about);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedNotice(false);

    const cleanUsername = normalizeUsername(username);
    if (!displayName.trim()) {
      setError('Display name is required.');
      return;
    }
    if (!isValidUsernameFormat(cleanUsername)) {
      setError(
        'Username must be 3–24 characters using lowercase letters, numbers, and underscores.'
      );
      return;
    }

    setSaving(true);
    try {
      await updateUserProfileDetails(profile, {
        displayName,
        username: cleanUsername,
        about,
      });
      setUsername(cleanUsername);
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 md:p-6">
      <div className="h-full w-full md:h-auto md:max-h-[90vh] md:max-w-md flex flex-col bg-white md:rounded-2xl md:shadow-xl overflow-hidden">
        <div className="bg-[#0b7d5c] text-white px-3 py-2.5 flex items-center gap-2 shrink-0 pt-safe">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-white/15 transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h2 className="text-base font-semibold">Profile &amp; Settings</h2>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div className="flex items-center gap-4">
            <Avatar
              name={displayName || profile.displayName}
              photoURL={profile.photoURL}
              isOnline={true}
              size="lg"
            />
            <div className="min-w-0">
              <p className="text-base font-semibold text-[#111b21] truncate">
                {profile.displayName}
              </p>
              <p className="text-sm text-[#0b7d5c] truncate">
                @{profile.username}
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          {savedNotice && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-sm text-emerald-800 flex items-center gap-2">
              <Check className="h-4 w-4 shrink-0" />
              <span>Profile updated</span>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label
                htmlFor="prof-name"
                className="block text-sm font-medium text-[#111b21] mb-1"
              >
                Display Name
              </label>
              <input
                id="prof-name"
                type="text"
                maxLength={MAX_DISPLAY_NAME_LENGTH}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#d1d7db] bg-[#f8faf9] px-3.5 text-sm text-[#111b21] focus:border-[#0b7d5c] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="prof-username"
                className="block text-sm font-medium text-[#111b21] mb-1"
              >
                Username
              </label>
              <input
                id="prof-username"
                type="text"
                maxLength={24}
                value={username}
                onChange={(e) =>
                  setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))
                }
                className="w-full min-h-[44px] rounded-xl border border-[#d1d7db] bg-[#f8faf9] px-3.5 text-sm text-[#111b21] focus:border-[#0b7d5c] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="prof-about"
                className="block text-sm font-medium text-[#111b21] mb-1"
              >
                About
              </label>
              <input
                id="prof-about"
                type="text"
                maxLength={MAX_ABOUT_LENGTH}
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#d1d7db] bg-[#f8faf9] px-3.5 text-sm text-[#111b21] focus:border-[#0b7d5c] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[44px] rounded-xl bg-[#0b7d5c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#086348] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </form>

          <div className="pt-3 border-t border-[#e9edef] space-y-3">
            <button
              type="button"
              onClick={onToggleSound}
              className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#e9edef] flex items-center justify-between text-sm font-medium text-[#111b21] hover:bg-[#f8faf9] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                {soundEnabled ? (
                  <Bell className="h-4 w-4 text-[#0b7d5c]" />
                ) : (
                  <BellOff className="h-4 w-4 text-[#667781]" />
                )}
                <span>Message Notification Sound</span>
              </span>
              <span className="text-xs font-semibold text-[#0b7d5c]">
                {soundEnabled ? 'On' : 'Off'}
              </span>
            </button>

            <PWAInstallButton variant="card" />

            <button
              type="button"
              onClick={() => void logoutUser(profile.uid)}
              className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-red-50 text-red-600 text-sm font-semibold hover:bg-red-100 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
