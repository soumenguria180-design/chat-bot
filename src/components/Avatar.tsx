import React, { useState } from 'react';

interface AvatarProps {
  name: string;
  photoURL?: string;
  isOnline?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const AVATAR_TONES = [
  'bg-[#0b7d5c] text-white',
  'bg-[#1e6f5c] text-white',
  'bg-[#2b7a78] text-white',
  'bg-[#3d5a80] text-white',
  'bg-[#6b4c7b] text-white',
  'bg-[#8c5e3c] text-white',
];

function getTone(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return '?';
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${Array.from(parts[0])[0] ?? ''}${Array.from(parts[1])[0] ?? ''}`.toUpperCase();
  }
  return (Array.from(clean)[0] ?? '?').toUpperCase();
}

export const Avatar: React.FC<AvatarProps> = ({
  name,
  photoURL,
  isOnline = false,
  size = 'md',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'h-10 w-10 text-sm'
      : size === 'lg'
        ? 'h-14 w-14 text-xl'
        : 'h-12 w-12 text-base';

  const dotDims =
    size === 'sm'
      ? 'h-2.5 w-2.5'
      : size === 'lg'
        ? 'h-3.5 w-3.5'
        : 'h-3 w-3';

  return (
    <div className={`relative shrink-0 ${dims}`}>
      {photoURL && !imgFailed ? (
        <img
          src={photoURL}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full rounded-full object-cover bg-[#d7e2dc]"
        />
      ) : (
        <div
          className={`h-full w-full rounded-full flex items-center justify-center font-semibold select-none ${getTone(name)}`}
        >
          {getInitials(name)}
        </div>
      )}
      {isOnline && (
        <span
          aria-label="Online"
          className={`absolute bottom-0 right-0 rounded-full bg-[#25d366] ring-2 ring-white ${dotDims}`}
        />
      )}
    </div>
  );
};
