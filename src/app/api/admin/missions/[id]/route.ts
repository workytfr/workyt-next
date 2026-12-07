import { NextRequest, NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import connectDB from "@/lib/mongodb";
import Quest from "@/models/Quest";
import QuestProgress from "@/models/QuestProgress";
import { missionStaff, parseMission } from "@/lib/missionAdmin";

/**
 * PATCH /api/admin/missions/[id] — modifie une mission ponctuelle.
 * Body complet (même formulaire que la création), ou { isActive } seul pour l'activer / la couper.
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        if (!(await missionStaff())) return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
        const { id } = await params;
        if (!isValidObjectId(id)) return NextResponse.json({ error: "Mission invalide" }, { status: 400 });

        const body = await req.json().catch(() => null);
        await connectDB();
        const quest: any = await Quest.findOne({ _id: id, type: "event" });
        if (!quest) return NextResponse.json({ error: "Mission introuvable" }, { status: 404 });

        if (body && Object.keys(body).length === 1 && typeof body.isActive === "boolean") {
            quest.isActive = body.isActive;
            await quest.save();
            return NextResponse.json({ success: true });
        }

        const parsed = parseMission(body);
        if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
        const m = parsed.mission;

        quest.name = m.name;
        quest.description = m.description;
        quest.proofPrompt = m.proofPrompt;
        quest.rewards = m.rewards;
        quest.isActive = m.isActive;
        quest.startDate = m.startDate;
        quest.endDate = m.endDate;
        // Le lot change tant que personne n'a gagné ; un tirage fait reste figé
        if (!quest.raffle?.winner) {
            quest.raffle = m.rafflePrize ? { prize: m.rafflePrize } : undefined;
        }
        await quest.save();

        // Garder la période des progressions alignée sur les nouvelles dates
        await QuestProgress.updateMany({ quest: quest._id }, { $set: { periodStart: m.startDate, periodEnd: m.endDate } });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("PATCH /api/admin/missions/[id] :", error);
        return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
    }
}
