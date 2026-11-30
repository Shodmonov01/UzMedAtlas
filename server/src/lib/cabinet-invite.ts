import { prisma } from "./db";
import { sameSignature, signValue } from "./auth";

/** How long a clinic's cabinet invitation stays valid. */
export const CABINET_INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** A clinic's cabinet invitation lets whoever opens it create an account (or sign in to one) and take the clinic into
 *  it. It needs no table: the token is the clinic, its expiry and an HMAC over both and the clinic's current owner.
 *  So it stops working when it expires and as soon as it has been used (the clinic then has another owner). */
function signature(clinicId: string, exp: number, ownerId: string | null) {
  // 128 bits of the HMAC: plenty for a link, and short enough for a URL path segment (Fastify allows 100 characters).
  return signValue(`cabinet-invite:${clinicId}:${exp}:${ownerId ?? "-"}`).slice(0, 32);
}

export function createCabinetInviteToken(clinic: { id: string; ownerId: string | null }, now = Date.now()) {
  const exp = now + CABINET_INVITE_TTL_MS;
  // The expiry goes in base 36 to keep the link short.
  return { token: `${clinic.id}.${exp.toString(36)}.${signature(clinic.id, exp, clinic.ownerId)}`, expiresAt: new Date(exp).toISOString() };
}

/** The clinic a still valid invitation is for, or null. */
export async function readCabinetInvite(token: string) {
  const [clinicId, expRaw, sig, ...rest] = token.split(".");
  const exp = /^[0-9a-z]{1,12}$/.test(expRaw ?? "") ? parseInt(expRaw!, 36) : NaN;
  if (rest.length || !clinicId || !/^[A-Za-z0-9_-]{8,64}$/.test(clinicId) || !sig || !/^[0-9a-f]{32}$/.test(sig)) return null;
  if (!Number.isFinite(exp) || exp < Date.now()) return null;
  const clinic = await prisma.clinic.findUnique({
    where: { id: clinicId },
    select: { id: true, ownerId: true, nameEn: true, nameRu: true, logoUrl: true, city: true },
  });
  if (!clinic || !sameSignature(sig, signature(clinic.id, exp, clinic.ownerId))) return null;
  return clinic;
}
