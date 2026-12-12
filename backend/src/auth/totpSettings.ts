import { db } from '../db';
import { CONFIG } from '../config';

const TOTP_SECRET_KEY = 'admin_totp_secret';
const TOTP_PENDING_KEY = 'admin_totp_pending';

export type TotpSource = 'env' | 'db' | 'none';

export interface EffectiveTotpConfig {
  secret: string;
  source: TotpSource;
}

/**
 * Resolve the active TOTP secret. An explicit ADMIN_TOTP_SECRET env var
 * takes precedence as an immutable server-level policy; otherwise, a secret
 * configured through the dashboard Settings tab (persisted in Setting) is used.
 */
export async function getEffectiveTotpConfig(): Promise<EffectiveTotpConfig> {
  if (CONFIG.ADMIN_TOTP_SECRET) {
    return { secret: CONFIG.ADMIN_TOTP_SECRET, source: 'env' };
  }
  const setting = await db.setting.findUnique({ where: { key: TOTP_SECRET_KEY } });
  if (setting?.value) {
    return { secret: setting.value, source: 'db' };
  }
  return { secret: '', source: 'none' };
}

export async function savePendingTotpSecret(secret: string): Promise<void> {
  await db.setting.upsert({
    where: { key: TOTP_PENDING_KEY },
    create: { key: TOTP_PENDING_KEY, value: secret },
    update: { value: secret },
  });
}

export async function getPendingTotpSecret(): Promise<string | null> {
  const setting = await db.setting.findUnique({ where: { key: TOTP_PENDING_KEY } });
  return setting?.value || null;
}

export async function activateTotpSecret(secret: string): Promise<void> {
  await db.$transaction([
    db.setting.upsert({
      where: { key: TOTP_SECRET_KEY },
      create: { key: TOTP_SECRET_KEY, value: secret },
      update: { value: secret },
    }),
    db.setting.deleteMany({ where: { key: TOTP_PENDING_KEY } }),
  ]);
}

export async function clearDbTotpSecret(): Promise<void> {
  await db.setting.deleteMany({
    where: { key: { in: [TOTP_SECRET_KEY, TOTP_PENDING_KEY] } },
  });
}
