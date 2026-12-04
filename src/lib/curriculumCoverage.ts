import CurriculumNode from "@/models/CurriculumNode";
import Course from "@/models/Course";
import Quiz from "@/models/Quiz";
import Revision from "@/models/Revision";

/**
 * Couverture du programme par le contenu Workyt. Une compétence est
 *   done     un cours publié est rattaché à son chapitre, ou un quiz, ou une
 *            fiche certifiée la vise
 *   pending  un cours rattaché existe mais n'est pas encore publié
 *   todo     rien ne la traite
 * Utilisé par l'espace rédacteurs (/api/curriculum/coverage) et par la page
 * publique /programmes : une seule règle pour les deux.
 */
export type SkillState = "done" | "pending" | "todo";

export interface CoveredChapter {
    nodeId: string;
    cycle: string;
    level: string;
    subject: string;
    theme: string;
    chapter: string;
    order: number;
    examFrequency: number;
    version: string;
    sourceReference?: string;
    updatedAt?: Date;
    courses: { id: string; title: string; status: string }[];
    quizzes: number;
    skills: { id: string; description: string; difficulty: number; state: SkillState }[];
}

export async function loadCoverage(): Promise<CoveredChapter[]> {
    const [nodes, quizSkills, ficheSkills, courses] = await Promise.all([
        CurriculumNode.find({})
            .select("nodeId cycle level subject theme chapter order examFrequency skills linkedContent version sourceReference updatedAt")
            .sort({ subject: 1, order: 1 })
            .lean<any[]>(),
        Quiz.distinct("competencies"),
        Revision.distinct("competencies", { status: { $in: ["Certifiée", "Vérifiée"] } }),
        Course.find({ status: { $ne: "annule" } }).select("title status").lean<any[]>(),
    ]);

    const courseById = new Map(courses.map((c) => [String(c._id), c]));
    const covered = new Set<string>([...quizSkills, ...ficheSkills].filter(Boolean).map(String));

    return nodes.map((n) => {
        const linked = (n.linkedContent?.courses || []).map((id: unknown) => courseById.get(String(id))).filter(Boolean);
        const published = linked.some((c: any) => c.status === "publie");
        return {
            nodeId: n.nodeId,
            cycle: n.cycle,
            level: n.level,
            subject: n.subject,
            theme: n.theme,
            chapter: n.chapter,
            order: n.order || 0,
            examFrequency: n.examFrequency || 0,
            version: n.version,
            sourceReference: n.sourceReference,
            updatedAt: n.updatedAt,
            courses: linked.map((c: any) => ({ id: String(c._id), title: c.title, status: c.status })),
            quizzes: (n.linkedContent?.quizzes || []).length,
            skills: (n.skills || []).map((s: any) => ({
                id: s.skillId,
                description: s.description,
                difficulty: s.difficulty,
                state: (published || covered.has(s.skillId) ? "done" : linked.length ? "pending" : "todo") as SkillState,
            })),
        };
    });
}
