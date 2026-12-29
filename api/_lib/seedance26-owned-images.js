'use strict';

const { createHash } = require('node:crypto');

function seedance26OwnerPrefix(userId) {
  if (typeof userId !== 'string' || !userId) return null;
  return 'seedance/2-6/' + createHash('sha256').update(userId).digest('hex') + '/';
}

function isOwnedSeedance26Image(value, { userId, env = process.env } = {}) {
  if (typeof value !== 'string' || !userId || !env.SUPABASE_URL) return false;
  const bucket = env.SUPABASE_REFERENCE_BUCKET || 'reference-images';
  try {
    const u = new URL(value);
    const prefix = '/storage/v1/object/public/' + encodeURIComponent(bucket) + '/' + seedance26OwnerPrefix(userId);
    return u.protocol === 'https:' && u.origin === new URL(env.SUPABASE_URL).origin &&
      !u.username && !u.password && !u.search && !u.hash &&
      u.pathname.startsWith(prefix) && /^[a-z0-9_.-]+\.(?:png|jpe?g|webp)$/i.test(u.pathname.slice(prefix.length));
  } catch (_) { return false; }
}

module.exports = { seedance26OwnerPrefix, isOwnedSeedance26Image };
