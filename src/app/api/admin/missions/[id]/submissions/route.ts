import { NextRequest, NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import connectDB from "@/lib/mongodb";
import QuestSubmission from "@/models/QuestSubmission";
import "@/models/User";
import { missionStaff } from "@/lib/missionAdmin";
import { proofFileName } from "@/lib/questProofStorage";

/** GET /api/admin/missions/[id]/submissions?status=pending|approved|rejected — photos reçues */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        if (!(await missionStaff())) return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
        const { id } = await params;
        if (!isValidObjectId(id)) return NextResponse.json({ error: "Mission invalide" }, { status: 400 });

        const status = new URL(req.url).searchParams.get("status");
        const filter: Record<string, unknown> = { quest: id };
        if (status === "pending" || status === "approved" || status === "rejected") filter.status = status;

        await connectDB();
        const rows: any[] = await QuestSubmission.find(filter)
            .sort({ createdAt: status === "pending" ? 1 : -1 }) // à valider : les plus anciennes d'abord
            .limit(200)
            .populate("user", "username name")
            .lean();

        return NextResponse.json({
            submissions: rows.map((s) => ({
                id: String(s._id),
                user: s.user ? { id: String(s.user._id), username: s.user.username, name: s.user.name } : null,
                photoUrl: `/api/media/quest-proof/${proofFileName(s.photoKey)}`,
                comment: s.comment || "",
                publishConsent: !!s.publishConsent,
                status: s.status,
                rejectReason: s.rejectReason || null,
                createdAt: s.createdAt,
            })),
        });
    } catch (error) {
        console.error("GET /api/admin/missions/[id]/submissions :", error);
        return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
    }
}
