import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/db";
import {
  ensureSessionId,
  getAdminPrincipal,
  getClinicOwnerId,
  hashPassword,
  setClinicSession,
  verifyPassword,
} from "../lib/auth";
import { checkRateLimit } from "../lib/rate-limit";
import { createCabinetInviteToken, readCabinetInvite } from "../lib/cabinet-invite";
import { createTelegramInvite, revokeTelegramTarget, telegramConfigured } from "../lib/telegram";

const joinSchema = z.object({
  email: z.string().trim().email().max(120).transform((v) => v.toLowerCase()),
  password: z.string().min(1).max(120),
});

/** Giving each clinic its own cabinet: the association creates an invitation link for a clinic, the clinic opens it,
 *  creates its account (or signs in to one it has) and the clinic moves into that account with all its requests. */
export async function cabinetAccessRoutes(app: FastifyInstance) {
  // Who holds the clinic's cabinet now, and how many clinics that account holds (more than one: a shared account).
  app.get("/api/admin/clinics/:id/cabinet-access", async (request, reply) => {
    if (!(await getAdminPrincipal(request))) return reply.code(401).send({ error: "unauthorized" });
    const { id } = request.params as { id: string };
    const clinic = await prisma.clinic.findUnique({
      where: { id },
      select: { owner: { select: { email: true, name: true, _count: { select: { clinics: true } } } } },
    });
    if (!clinic) return reply.code(404).send({ error: "not_found" });
    return {
      owner: clinic.owner ? { email: clinic.owner.email, name: clinic.owner.name, clinicCount: clinic.owner._count.clinics } : null,
    };
  });

  // A new invitation link for the clinic (the page builds the full address from its own origin).
  app.post("/api/admin/clinics/:id/cabinet-invite", async (request, reply) => {
    if (!(await getAdminPrincipal(request))) return reply.code(401).send({ error: "unauthorized" });
    const { id } = request.params as { id: string };
    const clinic = await prisma.clinic.findUnique({ where: { id }, select: { id: true, ownerId: true } });
    if (!clinic) return reply.code(404).send({ error: "not_found" });
    return createCabinetInviteToken(clinic);
  });

  // The invitation page: which clinic it is for. Nothing else about the clinic or its owner goes out.
  app.get("/api/cabinet/join/:token", async (request, reply) => {
    const { token } = request.params as { token: string };
    const clinic = await readCabinetInvite(token);
    if (!clinic) return reply.code(404).send({ error: "invalid_invite" });
    return { clinic: { id: clinic.id, nameEn: clinic.nameEn, nameRu: clinic.nameRu, logoUrl: clinic.logoUrl, city: clinic.city } };
  });

  // Taking the invitation: a new email creates the account (password of 8+ characters), a known email must give its
  // password. The clinic then moves into that account and the browser is signed in to it.
  app.post("/api/cabinet/join/:token", async (request, reply) => {
    const sessionId = ensureSessionId(request, reply);
    if (!checkRateLimit(`cabinet-join:${sessionId}`, 8, 15 * 60 * 1000).ok || !checkRateLimit(`cabinet-join-ip:${request.ip}`, 30, 15 * 60 * 1000).ok) {
      return reply.code(429).send({ error: "rate_limit" });
    }
    const { token } = request.params as { token: string };
    const clinic = await readCabinetInvite(token);
    if (!clinic) return reply.code(410).send({ error: "invalid_invite" });
    const body = joinSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send({ error: "invalid_payload" });

    let owner = await prisma.clinicOwner.findUnique({ where: { email: body.data.email } });
    if (owner) {
      if (!verifyPassword(body.data.password, owner.passwordHash)) return reply.code(401).send({ error: "wrong_password" });
    } else {
      if (body.data.password.length < 8) return reply.code(400).send({ error: "weak_password" });
      owner = await prisma.clinicOwner.create({
        data: { email: body.data.email, name: (clinic.nameEn || clinic.nameRu).slice(0, 120), passwordHash: hashPassword(body.data.password) },
      });
    }

    if (owner.id !== clinic.ownerId) {
      const newOwnerId = owner.id;
      const moved = await prisma.$transaction(async (tx) => {
        // Only if nobody took the clinic in the meantime (the invitation is tied to the owner it was made for).
        const updated = await tx.clinic.updateMany({ where: { id: clinic.id, ownerId: clinic.ownerId }, data: { ownerId: newOwnerId } });
        if (!updated.count) return false;
        // Telegram notifications connected for the old account stop; the clinic connects its own from its cabinet.
        if (clinic.ownerId) await revokeTelegramTarget(tx, `clinic:${clinic.id}:${clinic.ownerId}`);
        return true;
      });
      if (!moved) return reply.code(410).send({ error: "invalid_invite" });
    }

    setClinicSession(reply, owner.id);
    return { ok: true, clinicId: clinic.id };
  });

  // The clinic's own Telegram invitation, made from its cabinet (no need to ask a moderator).
  app.post("/api/cabinet/clinics/:id/telegram/invite", async (request, reply) => {
    const ownerId = getClinicOwnerId(request);
    if (!ownerId) return reply.code(401).send({ error: "unauthorized" });
    const { id } = request.params as { id: string };
    const clinic = await prisma.clinic.findFirst({ where: { id, ownerId }, select: { id: true } });
    if (!clinic) return reply.code(404).send({ error: "not_found" });
    if (!telegramConfigured()) return reply.code(503).send({ error: "telegram_not_configured" });
    return prisma.$transaction((tx) =>
      createTelegramInvite(tx, { subject: `clinic:${id}:${ownerId}`, kind: "clinic", clinicId: id, ownerId }, `owner:${ownerId}`),
    );
  });
}
