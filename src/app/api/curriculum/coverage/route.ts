import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import authMiddleware from "@/middlewares/authMiddleware";
import { hasPermission } from "@/lib/roles";
import Course from "@/models/Course";
import { LEVEL_TO_NIVEAU, levelRank } from "@/lib/curriculumLabels";
import { loadCoverage, type SkillState } from "@/lib/curriculumCoverage";

export const dynamic = "force-dynamic";

/**
 * GET /api/curriculum/coverage?level=5eme
 *
 * Pour l'espace des rédacteurs : chaque chapitre du programme d'un niveau,
 * avec ce qui le traite déjà sur Workyt (règle commune : lib/curriculumCoverage).
 * Les totaux de tous les niveaux sont toujours renvoyés (onglets) ; sans
 * `level`, seulement eux.
 */
export async function GET(req: NextRequest) {
    await dbConnect();
    try {
        const user = await authMiddleware(req);
        if (!user || !(await hasPermission(user, "dashboard.access"))) {
            return NextResponse.json({ error: "Accès interdit." }, { status: 403 });
        }

        const level = new URL(req.url).searchParams.get("level");
        const chapters = await loadCoverage();

        // Totaux par niveau (pour les onglets)
        const levels = new Map<string, { level: string; total: number; todo: number }>();
        for (const ch of chapters) {
            const l = levels.get(ch.level) || { level: ch.level, total: 0, todo: 0 };
            l.total += ch.skills.length;
            l.todo += ch.skills.filter((s: { state: SkillState }) => s.state === "todo").length;
            levels.set(ch.level, l);
        }
        const levelList = [...levels.values()].sort((a, b) => levelRank(a.level) - levelRank(b.level));

        if (!level) return NextResponse.json({ levels: levelList });

        // Cours du niveau qui ne sont rattachés à aucun chapitre (quel que soit le niveau du chapitre)
        const linkedIds = new Set(chapters.flatMap((c) => c.courses.map((x) => x.id)));
        const niveau = LEVEL_TO_NIVEAU[level];
        const courses = await Course.find({ status: { $ne: "annule" }, niveau }).select("title status matiere").lean<any[]>();
        const unlinked = courses
            .filter((c) => !linkedIds.has(String(c._id)))
            .map((c) => ({ id: String(c._id), title: c.title, status: c.status, matiere: c.matiere }));

        return NextResponse.json({ levels: levelList, chapters: chapters.filter((c) => c.level === level), unlinked });
    } catch (error: any) {
        console.error("Erreur GET /api/curriculum/coverage:", error.message);
        return NextResponse.json({ error: "Erreur interne du serveur" }, { status: 500 });
    }
}
