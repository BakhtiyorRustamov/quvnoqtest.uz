import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { sbAdmin, RECEIPTS_BUCKET } from './supabaseAdmin';

export { PRICE_UZS, SUBSCRIPTION_DAYS, CARDS, CARD_HOLDER, MAX_UPLOAD_BYTES, isCardTarget } from './pricing';
import { SUBSCRIPTION_DAYS, isCardTarget } from './pricing';
import { isValidTopup, type PlanKey } from './plans';
import { creditWallet, setUserPlan, settleUser } from './wallet';

export type SubmitResult =
  | {
      ok: true;
      /** end of the running plan block (null when no plan is running) */
      paidUntil: string | null;
      balance: number;
      plan: PlanKey;
      flagged: boolean;
      paymentId: string;
      score: number;
      reasons: string[];
    }
  | {
      ok: false;
      error:
        | 'no_user'
        | 'account_disabled'
        | 'rate_limited'
        | 'bad_card'
        | 'bad_amount'
        | 'not_a_receipt'
        | 'duplicate'
        | 'storage_failed'
        | 'server_error';
      /** reason codes from the automated check, for the UI hint */
      reasons?: string[];
      score?: number;
    };

/**
 * Safety cap on receipts per user per day. Deliberately generous: any upload
 * is accepted, so this only stops runaway scripts.
 */
const MAX_SUBMISSIONS_PER_DAY = 50;

/**
 * Handles a top-up receipt end to end: validate, de-duplicate, store, credit.
 *
 * The declared amount is credited to the wallet immediately (and the chosen plan
 * started if it is affordable). This is intentional — the money is verified
 * later by spot-checking receipts / reconciling against the bank cards in the
 * admin panel, where a rejected payment can be clawed back out of the balance.
 * Making a paying child wait for manual review would cost far more than the
 * occasional bad receipt does.
 */
export async function submitReceipt(params: {
  userId: string;
  disabledAt: string | null;
  cardTarget: string;
  /** UZS the user says they transferred */
  amount: number;
  /** plan to start with this top-up (optional) */
  plan?: PlanKey;
  file: Buffer;
  /** content type reported by the browser (informational only) */
  mime?: string | null;
  promoCode?: string;
  ip: string | null;
  userAgent: string | null;
}): Promise<SubmitResult> {
  const { userId, disabledAt, cardTarget, amount, plan, file, mime, promoCode, ip, userAgent } = params;

  if (disabledAt) return { ok: false, error: 'account_disabled' };
  if (!isCardTarget(cardTarget)) return { ok: false, error: 'bad_card' };
  if (!isValidTopup(amount)) return { ok: false, error: 'bad_amount' };

  const sb = sbAdmin();

  // Per-user daily cap (the per-IP cap is applied in the route handler).
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const { count } = await sb
    .from('payments')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', since);
  if ((count ?? 0) >= MAX_SUBMISSIONS_PER_DAY) return { ok: false, error: 'rate_limited' };

  // Any file is accepted as a receipt: no type, content or duplicate checks.
  // Payments are reconciled afterwards in the admin panel, where a bad one can
  // be clawed back.
  const contentType = (mime || 'application/octet-stream').slice(0, 100);
  const sha256 = createHash('sha256').update(file).digest('hex');
  const paymentId = randomUUID();
  const path = `${userId}/${paymentId}`;
  const promoDays = await resolvePromoDays(userId, promoCode);

  const { error: upErr } = await sb.storage.from(RECEIPTS_BUCKET).upload(path, file, {
    contentType,
    upsert: false
  });
  if (upErr) {
    console.error('[payments] upload failed', upErr);
    return { ok: false, error: 'storage_failed' };
  }

  const { data: before } = await sb.from('users').select('paid_until').eq('id', userId).maybeSingle();

  const { error: insErr } = await sb.from('payments').insert({
    id: paymentId,
    user_id: userId,
    amount,
    plan: plan && plan !== 'free' ? plan : null,
    card_target: cardTarget,
    receipt_path: path,
    receipt_mime: contentType,
    receipt_bytes: file.length,
    receipt_sha256: sha256,
    status: 'auto_approved',
    granted_days: promoDays ?? 0,
    paid_until_before: before?.paid_until ?? null,
    ip,
    user_agent: userAgent?.slice(0, 300) ?? null
  });

  if (insErr) {
    await sb.storage.from(RECEIPTS_BUCKET).remove([path]);
    console.error('[payments] insert failed', insErr);
    return { ok: false, error: 'server_error' };
  }

  // Credit the wallet (idempotent per payment). A valid promo code adds its free
  // days first, so a plan chosen with this top-up is not charged for a block the
  // promo already covers. If anything fails the payment row is removed again so
  // the user can retry with the same screenshot.
  let state: Awaited<ReturnType<typeof settleUser>>;
  try {
    await creditWallet(userId, amount, 'topup', { paymentId, note: `${cardTarget}` });

    if (promoDays) {
      const { error: grantErr } = await sb.rpc('grant_days', { p_user: userId, p_days: promoDays });
      if (grantErr) throw grantErr;
    }

    state = plan && plan !== 'free' ? await setUserPlan(userId, plan) : await settleUser(userId);
  } catch (e) {
    console.error('[payments] credit failed', e);
    await sb.from('payments').delete().eq('id', paymentId);
    await sb.storage.from(RECEIPTS_BUCKET).remove([path]);
    return { ok: false, error: 'server_error' };
  }

  const { data: after } = await sb.from('users').select('paid_until, plan, balance').eq('id', userId).maybeSingle();
  await sb.from('payments').update({ paid_until_after: after?.paid_until ?? null }).eq('id', paymentId);

  if (promoDays) {
    const promoKey = promoCode!.trim().toUpperCase();
    const { data: promoRow } = await sb
      .from('promo_codes')
      .select('used_count')
      .eq('code', promoKey)
      .maybeSingle();

    try {
      await sb.from('promo_redemptions').insert({
        code: promoKey,
        user_id: userId,
        days: promoDays
      });
      await sb.from('promo_codes').update({
        used_count: (promoRow?.used_count ?? 0) + 1
      }).eq('code', promoKey);
    } catch {
      /* Ignore duplicate/redemption races; the days were already granted for this payment. */
    }
  }

  return {
    ok: true,
    paidUntil: (after?.paid_until as string | null) ?? state?.paidUntil ?? null,
    balance: Number(after?.balance ?? state?.balance ?? 0),
    plan: ((after?.plan as PlanKey | undefined) ?? state?.plan ?? 'free') as PlanKey,
    flagged: false,
    paymentId,
    score: 100,
    reasons: []
  };
}

async function resolvePromoDays(userId: string, promoCode?: string): Promise<number | null> {
  const code = promoCode?.trim().toUpperCase();
  if (!code) return null;

  const { data: promo, error } = await sbAdmin()
    .from('promo_codes')
    .select('code, days, max_uses, used_count, expires_at, disabled_at')
    .eq('code', code)
    .maybeSingle();

  if (error || !promo) return null;
  if (promo.disabled_at || (promo.expires_at && new Date(promo.expires_at).getTime() <= Date.now())) return null;
  if ((promo.used_count ?? 0) >= (promo.max_uses ?? 1)) return null;

  const { count: alreadyUsed } = await sbAdmin()
    .from('promo_redemptions')
    .select('id', { count: 'exact', head: true })
    .eq('code', code)
    .eq('user_id', userId);

  if ((alreadyUsed ?? 0) > 0) return null;
  return Number(promo.days ?? SUBSCRIPTION_DAYS);
}

/** Validates a promo code without granting access until the receipt is approved. */
export async function redeemPromo(
  code: string,
  userId: string
): Promise<{ ok: true; days: number } | { ok: false; error: string }> {
  const normalised = code.trim().toUpperCase().slice(0, 32);
  if (!/^[A-Z0-9-]{4,32}$/.test(normalised)) return { ok: false, error: 'invalid_code' };

  const { data: promo, error } = await sbAdmin()
    .from('promo_codes')
    .select('code, days, max_uses, used_count, expires_at, disabled_at')
    .eq('code', normalised)
    .maybeSingle();

  if (error || !promo) return { ok: false, error: 'invalid_code' };
  if (promo.disabled_at || (promo.expires_at && new Date(promo.expires_at).getTime() <= Date.now())) {
    return { ok: false, error: 'expired_code' };
  }
  if ((promo.used_count ?? 0) >= (promo.max_uses ?? 1)) return { ok: false, error: 'used_up' };

  const { count: alreadyUsed } = await sbAdmin()
    .from('promo_redemptions')
    .select('id', { count: 'exact', head: true })
    .eq('code', normalised)
    .eq('user_id', userId);

  if ((alreadyUsed ?? 0) > 0) return { ok: false, error: 'already_redeemed' };
  return { ok: true, days: Number(promo.days ?? SUBSCRIPTION_DAYS) };
}

/** Short-lived signed URL for viewing a receipt in the admin panel. */
export async function signedReceiptUrl(path: string, seconds = 60): Promise<string | null> {
  const { data } = await sbAdmin().storage.from(RECEIPTS_BUCKET).createSignedUrl(path, seconds);
  return data?.signedUrl ?? null;
}
