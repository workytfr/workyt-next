import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { randomUUID } from "crypto";

/**
 * Photos des missions ponctuelles, rangées sur R2 sous quest-proofs/.
 *
 * Même chemin que les photos de profil (envoi par le serveur, pas d'URL signée :
 * le bucket n'a pas de règles CORS). Le bucket n'est pas public : les photos ne
 * sortent que par /api/media/quest-proof/<fichier>, réservé à l'équipe et à l'auteur.
 * Pas sur le S3 de Youss : derrière Cloudflare, ses PUT finissent bloqués.
 */

export const PROOF_MAX_BYTES = 6 * 1024 * 1024;

export const PROOF_MIME_EXT: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
};

/** UUID + extension image : rien d'autre ne doit sortir du dossier quest-proofs/. */
export const PROOF_FILE_PATTERN = /^[0-9a-f-]{36}\.(png|jpg|webp)$/i;

let client: S3Client | null = null;
function s3(): S3Client {
    client ??= new S3Client({
        region: process.env.S3_REGION,
        endpoint: process.env.S3_ENDPOINT,
        credentials: {
            accessKeyId: process.env.S3_ACCESS_KEY!,
            secretAccessKey: process.env.S3_SECRET_KEY!,
        },
    });
    return client;
}

/** Envoie la photo et renvoie sa clé (quest-proofs/<uuid>.<ext>). */
export async function putQuestProof(file: File): Promise<string> {
    const ext = PROOF_MIME_EXT[file.type];
    if (!ext) throw new Error("Formats acceptés : JPG, PNG ou WebP.");
    if (file.size <= 0 || file.size > PROOF_MAX_BYTES) throw new Error("Photo trop lourde (6 Mo maximum).");

    const key = `quest-proofs/${randomUUID()}.${ext}`;
    await s3().send(
        new PutObjectCommand({
            Bucket: process.env.S3_BUCKET_NAME!,
            Key: key,
            ContentType: file.type,
            Body: Buffer.from(await file.arrayBuffer()),
        }),
    );
    return key;
}

export async function getQuestProof(file: string): Promise<{ body: Uint8Array; contentType: string } | null> {
    try {
        const obj = await s3().send(
            new GetObjectCommand({ Bucket: process.env.S3_BUCKET_NAME!, Key: `quest-proofs/${file}` }),
        );
        const body = await obj.Body?.transformToByteArray();
        if (!body) return null;
        return { body, contentType: obj.ContentType || "image/jpeg" };
    } catch (error: any) {
        if (error?.name === "NoSuchKey") return null;
        throw error;
    }
}

/** Nom de fichier public d'une clé : quest-proofs/abc.jpg → abc.jpg */
export const proofFileName = (key: string) => key.replace(/^quest-proofs\//, "");
