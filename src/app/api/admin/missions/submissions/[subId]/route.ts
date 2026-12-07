import { NextRequest, NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import connectDB from "@/lib/mongodb";
import { missionStaff } from "@/lib/missionAdmin";
import { EventQuestService } from "@/lib/eventQuestService";

/** POST /api/admin/missions/submissions/[subId] — { decision: "approve" | "reject", reason? } */
export async function POST(req: NextRequest, { params }: { params: Promise<{ subId: string }> }) {
    try {
        const staff = await missionStaff();
        if (!staff) return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
        const { subId } = await params;
        if (!isValidObjectId(subId)) return NextResponse.json({ error: "Photo invalide" }, { status: 400 });

        const body = await req.json().catch(() => null);
        const decision = body?.decision;
        if (decision !== "approve" && decision !== "reject") {
            return NextResponse.json({ error: "Décision invalide" }, { status: 400 });
        }

        await connectDB();
        await EventQuestService.reviewSubmission(subId, staff.id, decision, body?.reason);
        return NextResponse.json({ success: true });
    } catch (error: any) {
        const message = error?.message || "Erreur serveur";
        const known = /déjà été traitée/.test(message);
        if (!known) console.error("POST /api/admin/missions/submissions/[subId] :", error);
        return NextResponse.json({ error: known ? message : "Erreur serveur" }, { status: known ? 409 : 500 });
    }
}
