import { NextRequest, NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import connectDB from "@/lib/mongodb";
import { missionStaff } from "@/lib/missionAdmin";
import { EventQuestService } from "@/lib/eventQuestService";

/** POST /api/admin/missions/[id]/draw — tire le gagnant parmi les participants validés (une seule fois) */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const staff = await missionStaff();
        if (!staff) return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
        const { id } = await params;
        if (!isValidObjectId(id)) return NextResponse.json({ error: "Mission invalide" }, { status: 400 });

        await connectDB();
        const result = await EventQuestService.drawRaffle(id, staff.id);
        return NextResponse.json(result);
    } catch (error: any) {
        const message = error?.message || "Erreur serveur";
        const known = /tirage|participant/.test(message);
        if (!known) console.error("POST /api/admin/missions/[id]/draw :", error);
        return NextResponse.json({ error: known ? message : "Erreur serveur" }, { status: known ? 400 : 500 });
    }
}
