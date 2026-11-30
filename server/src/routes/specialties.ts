import type { FastifyInstance } from "fastify";
import { withContentTranslations } from "../lib/content-i18n";
import { prisma } from "../lib/db";

export async function specialtiesRoutes(app: FastifyInstance) {
  app.addHook("preSerialization", async (_request, _reply, payload) => withContentTranslations(payload));

  app.get("/api/specialties", async () => {
    const rows = await prisma.specialty.findMany({
      where: { sortOrder: { lt: 900 } },
      orderBy: { sortOrder: "asc" },
      // How many clinics in the catalog (published ones) work in each specialty, for the home page's directions.
      include: { _count: { select: { clinics: { where: { clinic: { OR: [{ status: "published" }, { published: true }] } } } } } },
    });
    const items = rows.map(({ _count, ...specialty }) => ({ ...specialty, clinicCount: _count.clinics }));
    return { items };
  });
}
