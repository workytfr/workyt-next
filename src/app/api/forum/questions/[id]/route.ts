import { hasRole } from "@/lib/userRoles";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import dbConnect from "@/lib/mongodb";
import Question from "@/models/Question";
import Answer from "@/models/Answer";
import Revision from "@/models/Revision";
import User from "@/models/User";
import PointTransaction from "@/models/PointTransaction";
import Report from "@/models/Report";
import { normalizeText, wordStartRegex, scoreTitle } from "@/lib/searchQuery";
import { generateSignedUrl, extractFileKeyFromUrl, deleteFileFromStorage } from "@/lib/b2Utils";
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { buildIdSlug } from "@/utils/slugify";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        // Connexion à MongoDB
        await dbConnect();

        // Récupération des paramètres
        const { searchParams } = new URL(req.url);
        const page = parseInt(searchParams.get("page") || "1", 10);
        const limit = Math.min(Math.max(parseInt(searchParams.get("limit") || "10", 10) || 10, 1), 100);

        // 🔹 Await the params Promise
        const resolvedParams = await params;

        // Vérifier si l'ID est fourni
        if (!resolvedParams.id) {
            return NextResponse.json(
                { success: false, message: "ID de la question manquant." },
                { status: 400 }
            );
        }

        const question = await Question.findById(resolvedParams.id).populate({
            path: "user",
            select: "username points image",
        });

        if (!question) {
            return NextResponse.json(
                { success: false, message: "Question non trouvée." },
                { status: 404 }
            );
        }

        // 🔹 Générer des URLs signées pour les pièces jointes
        let signedFileURLs: string[] = [];
        if (question.attachments && question.attachments.length > 0) {
            signedFileURLs = await Promise.all(
                question.attachments.map(async (fileUrl: string) => {
                    try {
                        let fileKey = extractFileKeyFromUrl(fileUrl);
                        if (!fileKey) {
                            const rawKey = fileUrl.split("/").pop()?.split("?")[0] || "";
                            fileKey = rawKey.includes("/") ? rawKey : `uploads/${decodeURIComponent(rawKey)}`;
                        }
                        return await generateSignedUrl(process.env.S3_BUCKET_NAME!, fileKey);
                    } catch (err) {
                        console.error("Erreur signature URL pièce jointe:", err);
                        return null;
                    }
                })
            ).then((results) => results.filter(Boolean));
        }

        // 🔹 Récupérer les réponses avec pagination et username des auteurs
        const answers = await Answer.find({ question: resolvedParams.id })
            .populate({
                path: "user",
                select: "username points image",
            })
            .sort({ createdAt: 1 })
            .skip((page - 1) * limit)
            .limit(limit);

        const totalAnswers = await Answer.countDocuments({ question: resolvedParams.id });

        const relatedRevisions = await findRelatedRevisions(question);

        return NextResponse.json({
            success: true,
            question: {
                ...question.toObject(),
                attachments: signedFileURLs, // 🔹 URLs signées sécurisées
            },
            answers,
            revisions: relatedRevisions,
            pagination: {
                currentPage: page,
                totalPages: Math.ceil(totalAnswers / limit),
                totalAnswers,
            },
        });
    } catch (error: any) {
        console.error("❌ Erreur lors de la récupération de la question :", error.message);
        return NextResponse.json(
            { success: false, message: "Impossible de récupérer la question." },
            { status: 500 }
        );
    }
}

/**
 * DELETE /api/forum/questions/[id] - Supprimer une question (modérateur/admin uniquement)
 */
export async function DELETE(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        await dbConnect();
        
        const session = await getServerSession(authOptions);
        
        if (!session?.user?.email) {
            return NextResponse.json(
                { success: false, message: "Non authentifié." },
                { status: 401 }
            );
        }
        
        const user = await User.findOne({ email: session.user.email });
        if (!user) {
            return NextResponse.json(
                { success: false, message: "Utilisateur non trouvé." },
                { status: 404 }
            );
        }
        
        // Vérifier que l'utilisateur est modérateur ou admin
        if (!hasRole(user, "Admin", "Modérateur")) {
            return NextResponse.json(
                { success: false, message: "Accès non autorisé. Rôle modérateur requis." },
                { status: 403 }
            );
        }
        
        const { id } = await params;
        
        if (!id) {
            return NextResponse.json(
                { success: false, message: "ID de la question requis." },
                { status: 400 }
            );
        }
        
        // Récupérer la question
        const question = await Question.findById(id);
        if (!question) {
            return NextResponse.json(
                { success: false, message: "Question non trouvée." },
                { status: 404 }
            );
        }
        
        // Vérifier qu'il existe un signalement actif pour ce contenu (uniquement pour les modérateurs)
        const isAdmin = hasRole(user, "Admin");
        if (!isAdmin) {
            const existingReport = await Report.findOne({
                'reportedContent.type': 'forum_question',
                'reportedContent.id': id,
                status: { $in: ['en_attente', 'en_cours'] }
            });
            
            if (!existingReport) {
                return NextResponse.json(
                    { success: false, message: "Vous ne pouvez supprimer ce contenu que s'il fait l'objet d'un signalement actif." },
                    { status: 403 }
                );
            }
        }
        
        // Supprimer les pièces jointes de B2 si présentes
        if (question.attachments && question.attachments.length > 0) {
            console.log(`Suppression de ${question.attachments.length} pièce(s) jointe(s)...`);
            
            const deletionPromises = question.attachments.map(async (fileUrl: string) => {
                try {
                    if (!fileUrl || fileUrl.includes('undefined')) {
                        console.warn(`URL de fichier invalide ignorée: ${fileUrl}`);
                        return;
                    }
                    
                    const fileKey = extractFileKeyFromUrl(fileUrl);
                    if (!fileKey) {
                        console.warn(`Impossible d'extraire la clé du fichier: ${fileUrl}`);
                        return;
                    }
                    
                    const deletionSuccess = await deleteFileFromStorage(process.env.S3_BUCKET_NAME!, fileKey);
                    
                    if (deletionSuccess) {
                        console.log(`Fichier supprimé avec succès: ${fileKey}`);
                    } else {
                        console.warn(`Échec de la suppression du fichier: ${fileKey}`);
                    }
                } catch (error) {
                    console.error(`Erreur lors de la suppression du fichier ${fileUrl}:`, error);
                }
            });
            
            await Promise.all(deletionPromises);
        }
        
        // Récupérer toutes les réponses pour traitement
        const answers = await Answer.find({ question: id });
        
        // Pour chaque réponse validée ou meilleure réponse, retirer les points
        for (const answer of answers) {
            if (answer.status === 'Validée' || answer.status === 'Meilleure Réponse') {
                // Retirer les points à l'auteur de la réponse
                await User.findByIdAndUpdate(answer.user, { $inc: { points: -question.points } });
                
                // Enregistrer la transaction de points (retrait)
                await PointTransaction.create({
                    user: answer.user,
                    question: question._id,
                    answer: answer._id,
                    action: "deleteQuestion",
                    type: "perte",
                    points: -question.points,
                    createdAt: new Date(),
                });
            }
        }
        
        // Supprimer toutes les réponses associées
        await Answer.deleteMany({ question: id });
        
        // Supprimer la question
        await Question.findByIdAndDelete(id);

        revalidatePath(`/forum/${buildIdSlug(id, question.slug || question.title)}`);
        revalidatePath('/forum');

        return NextResponse.json(
            { success: true, message: "Question et réponses associées supprimées avec succès." },
            { status: 200 }
        );
        
    } catch (error: any) {
        console.error("❌ Erreur lors de la suppression de la question:", error.message);
        return NextResponse.json(
            { success: false, message: "Erreur lors de la suppression de la question." },
            { status: 500 }
        );
    }
}
/*
 * Fiches liées à une question du forum.
 *
 * Avant : les 4 premiers mots du titre, mots vides compris, cherchés n'importe
 * où dans le titre des fiches. « Je comprends pas la première partie » trouvait
 * donc toute fiche contenant « la » ou « pa ». On ne garde maintenant que les
 * mots qui portent le sujet, cherchés en début de mot, et on classe les fiches
 * par nombre de mots en commun. Aucune fiche ne vaut mieux qu'une fiche hors sujet.
 */

/** Mots fréquents dans les titres du forum qui ne disent rien du sujet. */
const FORUM_NOISE = new Set([
    // demande d'aide
    "aide", "aider", "besoin", "svp", "stp", "help", "urgent", "bonjour", "salut", "merci",
    "question", "questions", "probleme", "comprend", "comprends", "comprendre", "explication",
    "expliquer", "peux", "peut", "pouvez", "quelqu", "personne", "faire", "fait", "trouve",
    "trouver", "savoir", "sais", "veux", "voudrais", "pourriez", "aidez",
    // travail scolaire en général
    "exercice", "exercices", "exo", "exos", "devoir", "devoirs", "controle", "dm", "cours",
    "chapitre", "lecon", "partie", "correction", "corriger", "methode", "fiche", "revision",
    // niveaux : déjà filtrés par le champ level
    "seconde", "premiere", "terminale", "college", "lycee", "sixieme", "cinquieme",
    "quatrieme", "troisieme", "6eme", "5eme", "4eme", "3eme", "2nde", "1ere", "tle", "bac", "brevet",
    // petits mots que tokenize laisse passer
    "pas", "plus", "mon", "mes", "les", "avec", "sans", "cette", "comme", "tout", "tous", "elle",
    "est", "sont", "avoir", "etre", "quel", "quelle", "quels", "quelles", "pourquoi",
]);

async function findRelatedRevisions(question: { title: string; subject: string; classLevel: string }) {
    // Tout le titre (le sujet arrive souvent en fin de phrase), 6 mots utiles au plus
    const keywords = [
        ...new Set(normalizeText(question.title).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !FORUM_NOISE.has(w))),
    ].slice(0, 6);
    if (keywords.length === 0) return [];

    const candidates = await Revision.find({
        subject: question.subject,
        level: question.classLevel,
        $or: keywords.map((k) => ({ title: wordStartRegex(k) })),
    })
        .populate("author", "username points")
        .select("title content author likes createdAt")
        .limit(30)
        .lean<{ title: string; likes?: number }[]>();

    return candidates
        .map((r) => ({ r, score: scoreTitle(r.title, "", keywords) }))
        .sort((a, b) => b.score - a.score || (b.r.likes ?? 0) - (a.r.likes ?? 0))
        .slice(0, 2)
        .map((x) => x.r);
}
