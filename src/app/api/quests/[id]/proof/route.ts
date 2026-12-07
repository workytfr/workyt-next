import { NextRequest, NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { currentUserEmail } from "@/lib/bearerUser";
import connectDB from "@/lib/mongodb";
import User from "@/models/User";
import { EventQuestService } from "@/lib/eventQuestService";
import { rateLimit, rateLimitResponse } from "@/lib/rateLimit";

export const runtime = "nodejs";

/**
 * POST /api/quests/[id]/proof — envoie la photo d'une mission ponctuelle.
 * multipart : file (image), comment (texte), publishConsent ("true" | "false")
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const email = await currentUserEmail();
        if (!email) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });

        const rl = rateLimit(`quest-proof:${email}`, 5, 10 * 60_000);
        if (!rl.success) return rateLimitResponse(rl.retryAfterMs);

        const { id } = await params;
        if (!isValidObjectId(id)) return NextResponse.json({ error: "Mission invalide" }, { status: 400 });

        await connectDB();
        const user = await User.findOne({ email }).select("_id");
        if (!user) return NextResponse.json({ error: "Utilisateur non trouvé" }, { status: 404 });

        const form = await req.formData().catch(() => null);
        const file = form?.get("file");
        if (!(file instanceof File)) return NextResponse.json({ error: "Ajoute une photo." }, { status: 400 });

        await EventQuestService.submitProof(user._id.toString(), id, {
            file,
            comment: String(form?.get("comment") ?? ""),
            publishConsent: form?.get("publishConsent") === "true",
        });

        return NextResponse.json({ success: true }, { status: 201 });
    } catch (error: any) {
        const message = error?.message || "Erreur lors de l'envoi";
        // Erreurs métier (format, mission close, déjà envoyée) : 400 ; le reste : 500
        const known = /Formats|trop lourde|Mission|mission|déjà|participation/.test(message);
        if (!known) console.error("Erreur POST /api/quests/[id]/proof :", error);
        return NextResponse.json({ error: known ? message : "Erreur lors de l'envoi" }, { status: known ? 400 : 500 });
    }
}
