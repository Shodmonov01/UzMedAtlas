import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import {
  ARRIVAL_TYPES,
  CONTACT_METHODS,
  COUNTRIES,
  PREFERRED_HOURS,
} from "../lib/constants";
import { prisma } from "../lib/db";
import { ensureSessionId } from "../lib/auth";
import { checkRateLimit } from "../lib/rate-limit";
import { trackEvent } from "../lib/analytics";
import { isRecentDuplicate, normalizePhone, normalizeTelegramUsername, withTelegramLine } from "../lib/leads";
import { queueClinicNotification } from "../lib/telegram";

const leadBodySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  country: z.enum(COUNTRIES),
  phone: z.string().trim().min(8).max(40),
  email: z.string().trim().email().max(120).optional().nullable().or(z.literal("")),
  contactMethod: z.enum(CONTACT_METHODS),
  telegramUsername: z.string().trim().max(60).optional().nullable(),
  telegramPhone: z.string().trim().max(40).optional().nullable(),
  arrivalType: z.enum(ARRIVAL_TYPES).default("undecided"),
  arrivalDate: z.string().trim().max(40).optional().nullable(),
  medicalNeed: z.string().trim().max(1500).optional().nullable(),
  symptoms: z.string().trim().max(1500).optional().nullable(),
  preferredHours: z.enum(PREFERRED_HOURS).optional().nullable(),
  consent: z.literal(true),
  idempotencyKey: z.string().min(8).max(80).optional(),
  company: z.string().max(80).optional().nullable(),
  source: z.enum(["catalog", "checker"]).optional(),
  specialtySlug: z.string().trim().max(80).optional().nullable(),
  age: z.coerce.number().int().min(1).max(120).optional().nullable(),
  gender: z.enum(["female", "male", "prefer_not"]).optional().nullable(),
  duration: z
    .enum(["few_days", "few_weeks", "few_months", "more_than_year"])
    .optional()
    .nullable(),
  forChild: z.boolean().optional(),
  utmSource: z.string().trim().max(80).optional().nullable(),
  utmMedium: z.string().trim().max(80).optional().nullable(),
  utmCampaign: z.string().trim().max(80).optional().nullable(),
});

export async function leadsRoutes(app: FastifyInstance) {
  app.post("/api/clinics/:slug/leads", async (request, reply) => {
    const sessionId = ensureSessionId(request, reply);
    const limited = checkRateLimit(`lead:${sessionId}`, 10, 15 * 60 * 1000);
    if (!limited.ok) return reply.code(429).send({ error: "rate_limit" });

    const { slug } = request.params as { slug: string };
    const parsed = leadBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_payload", details: parsed.error.flatten() });
    }

    // honeypot
    if (parsed.data.company?.trim()) {
      return { ok: true, id: "ignored" };
    }

    if (parsed.data.contactMethod === "email" && !parsed.data.email) {
      return reply.code(400).send({ error: "email_required" });
    }

    const phone = parsed.data.phone.replace(/[^\d+]/g, "");
    if (!/^\+[0-9]{8,16}$/.test(phone)) {
      return reply.code(400).send({ error: "invalid_phone" });
    }

    const telegramUsername = normalizeTelegramUsername(parsed.data.telegramUsername);
    if (telegramUsername === null) {
      return reply.code(400).send({ error: "invalid_telegram" });
    }
    const telegramPhone = parsed.data.telegramPhone?.trim() ? normalizePhone(parsed.data.telegramPhone) : "";
    if (telegramPhone === null) {
      return reply.code(400).send({ error: "invalid_telegram_phone" });
    }

    const clinic = await prisma.clinic.findFirst({
      where: {
        slug,
        OR: [{ status: "published" }, { published: true }],
      },
    });
    if (!clinic) return reply.code(404).send({ error: "not_found" });

    const usedChecker =
      parsed.data.source === "checker" || Boolean(parsed.data.symptoms?.trim());
    if (!usedChecker && !parsed.data.medicalNeed?.trim()) {
      return reply.code(400).send({ error: "medical_need_required" });
    }

    const idempotencyKey = parsed.data.idempotencyKey || randomUUID();
    const existing = await prisma.lead.findUnique({ where: { idempotencyKey } });
    if (existing) {
      return { ok: true, id: existing.id, duplicate: true };
    }

    const recent = await prisma.lead.findFirst({
      where: { clinicId: clinic.id, phone, sessionId },
      orderBy: { createdAt: "desc" },
    });
    if (recent && isRecentDuplicate(recent.createdAt)) {
      return { ok: true, id: recent.id, duplicate: true };
    }

    let specialtyId: string | null = null;
    if (parsed.data.specialtySlug) {
      const specialty = await prisma.specialty.findUnique({
        where: { slug: parsed.data.specialtySlug },
      });
      specialtyId = specialty?.id ?? null;
    }

    let lead: Awaited<ReturnType<typeof prisma.lead.create>>;
    try {
      lead = await prisma.$transaction(async tx => {
      const created = await tx.lead.create({
      data: {
        clinicId: clinic.id,
        fullName: parsed.data.fullName,
        country: parsed.data.country,
        phone,
        email: parsed.data.email || null,
        contactMethod: parsed.data.contactMethod,
        arrivalType: parsed.data.arrivalType,
        arrivalDate:
          parsed.data.arrivalType === "undecided" ? null : parsed.data.arrivalDate || null,
        medicalNeed: withTelegramLine(parsed.data.medicalNeed, { username: telegramUsername || null, phone: telegramPhone || null }),
        symptoms: usedChecker ? parsed.data.symptoms || null : null,
        age: usedChecker ? parsed.data.age ?? null : null,
        gender: usedChecker ? parsed.data.gender ?? null : null,
        duration: usedChecker ? parsed.data.duration ?? null : null,
        forChild: usedChecker ? Boolean(parsed.data.forChild) : false,
        source: usedChecker ? "checker" : "catalog",
        status: "new",
        sessionId,
        idempotencyKey,
        preferredHours: parsed.data.preferredHours || "anytime",
        consentAt: new Date(),
        utmSource: parsed.data.utmSource || null,
        utmMedium: parsed.data.utmMedium || null,
        utmCampaign: parsed.data.utmCampaign || null,
        recommendedSpecialtyId: usedChecker ? specialtyId : null,
      },
    });
      await queueClinicNotification(tx, { clinic, eventKey: `lead:${created.id}`, title: "New patient request", audience: "both", leadId: created.id });
      return created;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const existing = await prisma.lead.findUnique({ where: { idempotencyKey } });
        if (existing) return { ok: true, id: existing.id, duplicate: true };
      }
      throw error;
    }

    await trackEvent(
      "lead_submit",
      {
        clinic: clinic.slug,
        method: parsed.data.contactMethod,
        source: usedChecker ? "checker" : "catalog",
      },
      sessionId,
    );

    return reply.code(201).send({ ok: true, id: lead.id });
  });
}
