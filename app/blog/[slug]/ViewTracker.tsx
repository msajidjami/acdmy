'use client';

import { useEffect, useRef } from 'react';
import {
  PROFILE_COOKIE,
  parseProfile,
  serializeProfile,
  updateProfile,
} from '@/app/lib/recommendation';

type Props = {
  slug: string;
  category: string;
  language: string;
};

/* ✅ Urdu/Arabic slug کے لیے safe encode (double-encode سے بچاؤ) */
function safeEncode(s: string): string {
  try {
    return encodeURIComponent(decodeURIComponent(s));
  } catch {
    return encodeURIComponent(s);
  }
}

/* ✅ کچھ browsers میں storage بند ہوتی ہے، اس لیے try/catch */
function wasViewed(key: string): boolean {
  try {
    return sessionStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function markViewed(key: string) {
  try {
    sessionStorage.setItem(key, '1');
  } catch {
    // storage بند ہو تو نظر انداز کریں
  }
}

/* ✅ قاری کی دلچسپی کا profile (cookie) */
function updateInterest(slug: string, category: string, language: string) {
  try {
    const cookieValue = document.cookie
      .split('; ')
      .find((row) => row.startsWith(`${PROFILE_COOKIE}=`))
      ?.slice(PROFILE_COOKIE.length + 1);

    const profile = parseProfile(cookieValue);
    const updated = updateProfile(profile, { category, language, slug });
    const maxAge = 60 * 60 * 24 * 180;

    document.cookie = `${PROFILE_COOKIE}=${serializeProfile(updated)}; path=/; max-age=${maxAge}; SameSite=Lax`;
  } catch {
    // profile خراب ہو تو صفحہ نہ رکے
  }
}

export default function ViewTracker({ slug, category, language }: Props) {
  // آخری track ہونے والا slug، تاکہ ایک مضمون دو بار نہ گنا جائے
  const trackedSlug = useRef<string | null>(null);

  useEffect(() => {
    if (!slug || trackedSlug.current === slug) return;
    trackedSlug.current = slug;

    updateInterest(slug, category, language);

    const sessionKey = `viewed_${slug}`;
    if (wasViewed(sessionKey)) return;

    fetch(`/api/articles/${safeEncode(slug)}/view`, {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
      keepalive: true,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success) markViewed(sessionKey);
      })
      .catch(() => {});
  }, [slug, category, language]);

  return null;
}