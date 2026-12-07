import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import connectDB from "@/lib/mongodb";
import Quest from "@/models/Quest";
import QuestProgress from "@/models/QuestProgress";
import QuestSubmission from "@/models/QuestSubmission";
import "@/models/User";
import { missionStaff, parseMission } from "@/lib/missionAdmin";

/** GET /api/admin/missions — missions ponctuelles, avec leurs compteurs */
export async function GET() {
    try {
        if (!(await missionStaff())) return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
        await connectDB();

        const missions: any[] = await Quest.find({ type: "event" })
            .sort({ startDate: -1 })
            .populate("raffle.winner", "username")
            .lean();
        const ids = missions.map((m) => m._id);

        const [subs, done] = await Promise.all([
            QuestSubmission.aggregate([
                { $match: { quest: { $in: ids } } },
                {
                    $group: {
                        _id: { quest: "$quest", status: "$status" },
                        count: { $sum: 1 },
                        consent: { $sum: { $cond: ["$publishConsent", 1, 0] } },
                    },
                },
            ]),
            QuestProgress.aggregate([
                { $match: { quest: { $in: ids }, status: { $in: ["completed", "claimed"] } } },
                { $group: { _id: "$quest", count: { $sum: 1 } } },
            ]),
        ]);

        const counts = new Map<string, { pending: number; approved: number; rejected: number; consent: number; participants: number }>();
        const get = (id: string) => {
            if (!counts.has(id)) counts.set(id, { pending: 0, approved: 0, rejected: 0, consent: 0, participants: 0 });
            return counts.get(id)!;
        };
        for (const s of subs) {
            const c = get(String(s._id.quest));
            (c as any)[s._id.status] = s.count;
            if (s._id.status === "approved") c.consent += s.consent;
        }
        for (const d of done) get(String(d._id)).participants = d.count;

        return NextResponse.json({
            missions: missions.map((m) => ({
                id: String(m._id),
                name: m.name,
                description: m.description,
                proofPrompt: m.proofPrompt || "",
                startDate: m.startDate,
                endDate: m.endDate,
                isActive: m.isActive,
                rewards: m.rewards,
                raffle: m.raffle?.prize
                    ? {
                          prize: m.raffle.prize,
                          winner: m.raffle.winner ? { id: String(m.raffle.winner._id), username: m.raffle.winner.username } : null,
                          drawnAt: m.raffle.drawnAt || null,
                      }
                    : null,
                counts: counts.get(String(m._id)) ?? { pending: 0, approved: 0, rejected: 0, consent: 0, participants: 0 },
            })),
        });
    } catch (error) {
        console.error("GET /api/admin/missions :", error);
        return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
    }
}

/** POST /api/admin/missions — crée une mission ponctuelle */
export async function POST(req: NextRequest) {
    try {
        if (!(await missionStaff())) return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
        const parsed = parseMission(await req.json().catch(() => null));
        if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
        const m = parsed.mission;

        await connectDB();
        const quest = await Quest.create({
            slug: `event-${randomUUID().slice(0, 8)}`,
            name: m.name,
            description: m.description,
            proofPrompt: m.proofPrompt,
            type: "event",
            condition: { action: m.action, target: 1 },
            rewards: m.rewards,
            isActive: m.isActive,
            startDate: m.startDate,
            endDate: m.endDate,
            ...(m.rafflePrize ? { raffle: { prize: m.rafflePrize } } : {}),
        });
        return NextResponse.json({ id: String(quest._id) }, { status: 201 });
    } catch (error) {
        console.error("POST /api/admin/missions :", error);
        return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
    }
}
