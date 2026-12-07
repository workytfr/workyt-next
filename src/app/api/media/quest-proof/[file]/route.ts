import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { hasPermission } from "@/lib/roles";
import connectDB from "@/lib/mongodb";
import QuestSubmission from "@/models/QuestSubmission";
import { getQuestProof, PROOF_FILE_PATTERN } from "@/lib/questProofStorage";

export const runtime = "nodejs";

/**
 * Photo d'une mission ponctuelle. Privée : visible par son auteur et par
 * l'équipe qui valide (quest.manage), jamais en accès libre — l'élève n'a
 * peut-être pas donné son accord pour la publication.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ file: string }> }) {
    try {
        const { file } = await params;
        if (!PROOF_FILE_PATTERN.test(file)) {
            return NextResponse.json({ error: "Fichier invalide." }, { status: 400 });
        }

        const session = await getServerSession(authOptions);
        if (!session?.user?.id) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });

        if (!(await hasPermission(session.user, "quest.manage"))) {
            await connectDB();
            const own = await QuestSubmission.exists({ user: session.user.id, photoKey: `quest-proofs/${file}` });
            if (!own) return NextResponse.json({ error: "Non autorisé." }, { status: 403 });
        }

        const proof = await getQuestProof(file);
        if (!proof) return NextResponse.json({ error: "Introuvable." }, { status: 404 });

        return new NextResponse(Buffer.from(proof.body), {
            headers: {
                "Content-Type": proof.contentType,
                // Privé : pas de cache partagé (Cloudflare) sur une photo d'élève
                "Cache-Control": "private, max-age=3600",
            },
        });
    } catch (error) {
        console.error("Erreur GET /api/media/quest-proof :", error);
        return NextResponse.json({ error: "Erreur serveur." }, { status: 500 });
    }
}
