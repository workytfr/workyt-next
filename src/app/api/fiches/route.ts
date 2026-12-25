import { NextRequest, NextResponse } from "next/server";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { v4 as uuidv4 } from "uuid";
import Revision from "@/models/Revision";
import User from "@/models/User";
import PointTransaction from '@/models/PointTransaction';
import authMiddleware from "@/middlewares/authMiddleware";
import dbConnect from "@/lib/mongodb";
import { rateLimit, rateLimitResponse } from '@/lib/rateLimit';
import { hasPermission } from "@/lib/roles";
import { notifySeo } from '@/lib/seoNotify';
import { buildIdSlug } from '@/utils/slugify';
import { fichePoints } from '@/lib/fichePoints';

// Configuration de Cloudflare R2 via AWS SDK
const s3 = new S3Client({
    region: process.env.S3_REGION,
    endpoint: process.env.S3_ENDPOINT,
    credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY!,
        secretAccessKey: process.env.S3_SECRET_KEY!,
    },
});

const bucketName = process.env.S3_BUCKET_NAME!;

// Fonction pour convertir un File en Buffer
async function fileToBuffer(file: File): Promise<Buffer> {
    const arrayBuffer = await file.arrayBuffer();
    return Buffer.from(arrayBuffer);
}

// Pièces jointes acceptées : le type est déduit de l'extension, jamais de
// file.type (fourni par le client). Un .html ou un .svg téléversé ici était
// ensuite servi tel quel par /api/file-proxy (XSS stocké).
const ALLOWED_FILE_TYPES: Record<string, string> = {
    pdf: "application/pdf",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    gif: "image/gif",
    // Fiche Workyt Ultra : du JSON, lu par le lecteur du site (jamais servi inline).
    wkt: "application/json",
};
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_FILES = 10;

function fileExtension(name: string): string {
    return name.split(".").pop()?.toLowerCase() ?? "";
}

// Un .wkt doit être une fiche Workyt Ultra (JSON « format: workyt-ultra »).
async function isWorkytUltraFiche(file: File): Promise<boolean> {
    try {
        const doc = JSON.parse(await file.text());
        return doc?.format === "workyt-ultra" && (doc.kind === undefined || doc.kind === "fiche") && Array.isArray(doc.pages);
    } catch {
        return false;
    }
}

// Fonction pour téléverser un fichier sur Cloudflare R2
async function uploadFileToR2(file: File) {
    try {
        const sanitizedFileName = file.name.replace(/[<>:"/\\|?*]+/g, "_");
        const fileKey = `fiches/${uuidv4()}-${sanitizedFileName}`;
        const fileBuffer = await fileToBuffer(file);

        await s3.send(
            new PutObjectCommand({
                Bucket: bucketName,
                Key: fileKey,
                Body: fileBuffer,
                ContentType: ALLOWED_FILE_TYPES[fileExtension(file.name)],
                ACL: "public-read",
            })
        );

        // Vérifier que nous avons une URL de base valide
        const baseUrl = process.env.R2_PUBLIC_URL || process.env.S3_ENDPOINT;
        
        if (!baseUrl) {
            console.error("Aucune URL de base configurée pour R2. Vérifiez R2_PUBLIC_URL ou S3_ENDPOINT dans vos variables d'environnement.");
            throw new Error("Configuration R2 manquante");
        }
        
        return `${baseUrl}/${fileKey}`;
    } catch (error) {
        console.error("Erreur lors du téléversement :", error);
        throw new Error("Échec du téléversement du fichier.");
    }
}

// Route POST pour créer une fiche de révision
export async function POST(req: NextRequest) {
    try {
        await dbConnect();
        const user = await authMiddleware(req);
        if (!user || !user._id) {
            return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
        }

        // Rate limit: 5 fiches par minute par compte
        const rl = rateLimit(`fiche-create:${user._id}`, 5, 60_000);
        if (!rl.success) return rateLimitResponse(rl.retryAfterMs);

        const formData = await req.formData();
        const title = formData.get("title") as string;
        const content = formData.get("content") as string;
        const subject = formData.get("subject") as string;
        const level = formData.get("level") as string;
        const courseId = formData.get("courseId") as string | null;

        if (!title || !subject || !level) {
            return NextResponse.json({ error: "Données obligatoires manquantes." }, { status: 400 });
        }

        if (typeof title !== "string" || title.length > 200) {
            return NextResponse.json({ error: "Titre invalide (200 caractères max)." }, { status: 400 });
        }

        const files = formData.getAll("file").filter((v): v is File => v instanceof File);
        if (files.length > MAX_FILES) {
            return NextResponse.json({ error: `${MAX_FILES} fichiers maximum.` }, { status: 400 });
        }
        for (const file of files) {
            if (!ALLOWED_FILE_TYPES[fileExtension(file.name)]) {
                return NextResponse.json({ error: "Formats acceptés : PDF, PNG, JPG, WEBP, GIF, WKT." }, { status: 400 });
            }
            if (file.size > MAX_FILE_BYTES) {
                return NextResponse.json({ error: "Fichier trop lourd (20 Mo max)." }, { status: 400 });
            }
            if (fileExtension(file.name) === "wkt" && !(await isWorkytUltraFiche(file))) {
                return NextResponse.json({ error: "Ce fichier .wkt n'est pas une fiche Workyt Ultra valide." }, { status: 400 });
            }
        }

        const fileURLs: string[] = [];
        for (const file of files) {
            fileURLs.push(await uploadFileToR2(file));
        }

        const status = (await hasPermission(user, 'fiche.create')) ? "Certifiée" : "Non Certifiée";

        const newRevision = await Revision.create({
            title,
            content,
            subject,
            level,
            author: user._id,
            files: fileURLs,
            createdAt: new Date(),
            status,
            ...(courseId ? { courseId } : {}),
        });

        const { addPointsWithBoost } = await import('@/lib/pointsService');
        await addPointsWithBoost(user._id.toString(), fichePoints(content), 'createRevision', { revision: (newRevision as any)._id.toString() });

        // Mettre à jour la progression des quêtes
        const { QuestService } = await import('@/lib/questService');
        await QuestService.updateQuestProgress(user._id.toString(), 'fiche_create', { subject });

        // Verifier les badges
        const { BadgeService } = await import('@/lib/badgeService');
        await BadgeService.triggerBadgeCheck(user._id.toString());

        // Notifier les moteurs de recherche (revalidate sitemap + IndexNow)
        try {
            const fiche: any = newRevision;
            const slugForSeo = buildIdSlug(fiche._id.toString(), fiche.slug || fiche.title);
            notifySeo(`https://workyt.fr/fiches/${slugForSeo}`);
        } catch (seoErr) {
            console.error("notifySeo error (non blocking):", seoErr);
        }

        return NextResponse.json(newRevision, { status: 201 });
    } catch (error) {
        return NextResponse.json({ error: "Erreur lors de la création de la fiche." }, { status: 500 });
    }
}
