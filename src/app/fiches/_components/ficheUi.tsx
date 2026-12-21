import React from "react";
import Link from "next/link";
import Image from "next/image";
import { MessageCircle, ArrowUpRight, HeartHandshake } from "lucide-react";
import ContentCard from "@/components/wk/ContentCard";
import BookmarkButton from "@/components/BookmarkButton";
import { relativeTime } from "@/app/forum/_components/forumUi";
import { buildIdSlug } from "@/utils/slugify";
import { FicheIcon, FlammeIcon, FlashcardsIcon } from "@/components/ui/WkIcons";

/**
 * Briques des fiches de révision, sans hook : utilisables dans la liste
 * (client) comme dans les pages matière / niveau (serveur, ISR).
 */

/** Statuts de relecture d'une fiche : pastille avec badge et couleur (gris, vert, bleu). */
const STATUS_STYLE: Record<string, string> = {
    "Certifiée": "bg-[#eaf6fb] text-[#2f86b3] border-[#bfe3f2]",
    "Vérifiée": "bg-emerald-50 text-emerald-800 border-emerald-200",
    // Gris neutre, comme son badge : la fiche est visible, en attente de relecture
    "Non Certifiée": "bg-[#f4f2ef] text-[#6b625c] border-[rgba(26,21,18,0.12)]",
};

/**
 * Léger dégradé selon le statut : bleu pour « Certifiée », vert pour
 * « Vérifiée ». Il part du haut de la carte et s'efface vers le blanc ; une
 * fiche sans statut reste blanche. À poser en `style` sur la carte.
 */
const STATUS_TINT: Record<string, string> = {
    "Certifiée": "linear-gradient(180deg, rgba(110, 193, 228, 0.22) 0%, rgba(110, 193, 228, 0.07) 38%, #ffffff 72%)",
    "Vérifiée": "linear-gradient(180deg, rgba(126, 217, 87, 0.24) 0%, rgba(126, 217, 87, 0.08) 38%, #ffffff 72%)",
};

/**
 * Version discrète pour les grilles : beaucoup de fiches sont certifiées, un
 * dégradé plein ferait virer toute la liste au bleu. Juste un voile en haut.
 */
const STATUS_TINT_SOFT: Record<string, string> = {
    "Certifiée": "linear-gradient(180deg, rgba(110, 193, 228, 0.12) 0%, rgba(110, 193, 228, 0.03) 30%, #ffffff 55%)",
    "Vérifiée": "linear-gradient(180deg, rgba(126, 217, 87, 0.13) 0%, rgba(126, 217, 87, 0.035) 30%, #ffffff 55%)",
};

export function ficheStatusTint(status?: string, soft = false): React.CSSProperties | undefined {
    const tints = soft ? STATUS_TINT_SOFT : STATUS_TINT;
    return status && tints[status] ? { backgroundImage: tints[status] } : undefined;
}

export function FicheStatusChip({ status, className = "" }: { status?: string; className?: string }) {
    if (!status || !STATUS_STYLE[status]) return null;
    return (
        <span className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-full border pl-0.5 pr-2.5 text-xs font-semibold ${STATUS_STYLE[status]} ${className}`}>
            <Image src={`/badge/${status}.svg`} alt="" width={20} height={20} className="h-5 w-5" />
            {status}
        </span>
    );
}

/** Aperçu texte d'une fiche (contenu markdown ou HTML) */
export function ficheExcerpt(content: string | undefined, max = 180): string {
    if (!content) return "";
    const text = content
        .replace(/<[^>]*>/g, " ")
        .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/```[\s\S]*?```/g, " ")
        .replace(/[#>*_`~|]/g, "")
        .replace(/\$\$?/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

/** Une fiche Workyt Ultra (.wkt) se lit de façon interactive sur le site. */
export function hasInteractiveFile(files?: unknown): boolean {
    return Array.isArray(files) && files.some((f) => typeof f === "string" && /\.wkt(\?|$)/i.test(f));
}

/**
 * Pastille « Interactive » : la fiche s'ouvre dans le lecteur Workyt Ultra
 * (cartes cliquables, caches à révéler, éléments à agrandir).
 */
export function InteractiveChip({ className = "" }: { className?: string }) {
    return (
        <span
            className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-full border border-[#ffd9bf] bg-[#fff3ea] pl-1.5 pr-2.5 text-xs font-semibold normal-case tracking-normal text-[#c24a0a] ${className}`}
            title="Fiche interactive : cartes cliquables, réponses à révéler, schémas à agrandir"
        >
            <FlashcardsIcon className="h-4 w-4" aria-hidden />
            Interactive
        </span>
    );
}

export interface FicheTileData {
    id: string;
    title: string;
    slug?: string;
    subject?: string;
    level?: string;
    status?: string;
    content?: string;
    likes?: number;
    comments?: number;
    date?: string | Date;
    /** Une pièce jointe est une fiche Workyt Ultra (.wkt). */
    interactive?: boolean;
}

/** Date d'une fiche : absolue par défaut (pages servies en cache), relative dans la liste */
function ficheDate(date: string | Date, relative: boolean) {
    return relative
        ? relativeTime(date)
        : new Date(date).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
}

/**
 * Une fiche en carte : même carte que les questions du forum (ContentCard).
 * `author` (avatar et nom, composants client) est passé déjà rendu pour que
 * ce composant reste utilisable côté serveur.
 */
export function FicheTile({
    f,
    author,
    showSubject = true,
    relativeDate = false,
}: {
    f: FicheTileData;
    author?: { avatar: React.ReactNode; name: React.ReactNode };
    showSubject?: boolean;
    relativeDate?: boolean;
}) {
    return (
        <ContentCard
            href={`/fiches/${buildIdSlug(f.id, f.slug || f.title)}`}
            style={ficheStatusTint(f.status, true)}
            title={f.title}
            subject={showSubject ? f.subject : undefined}
            kindLabel={
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--wk-accent)]">
                    <FicheIcon className="h-5 w-5" /> Fiche
                    {f.interactive && <InteractiveChip className="ml-1" />}
                </span>
            }
            level={f.level}
            status={<FicheStatusChip status={f.status} />}
            excerpt={ficheExcerpt(f.content)}
            avatar={author?.avatar}
            authorName={author?.name}
            meta={f.date ? ficheDate(f.date, relativeDate) : undefined}
            stats={
                <>
                    {typeof f.likes === "number" && (
                        <span className="inline-flex items-center gap-1" title={`${f.likes} j'aime`}>
                            <FlammeIcon className="h-4 w-4 text-[var(--wk-accent)]" /> {f.likes}
                        </span>
                    )}
                    {typeof f.comments === "number" && (
                        <span className="inline-flex items-center gap-1" title={`${f.comments} commentaire(s)`}>
                            <MessageCircle className="h-4 w-4" /> {f.comments}
                        </span>
                    )}
                </>
            }
            action={<BookmarkButton revisionId={f.id} size="sm" />}
        />
    );
}

/**
 * Les deux actions de l'en-tête des pages fiches : déposer une fiche, ou se
 * faire accompagner (suivi). Liens uniquement : utilisable côté serveur.
 */
export function FicheActions({ subject, level }: { subject?: string; level?: string }) {
    const qs = new URLSearchParams();
    if (subject) qs.set("subject", subject);
    if (level) qs.set("level", level);
    return (
        <div className="grid gap-3">
            <Link
                href="/fiches/creer"
                className="group flex items-center gap-4 rounded-3xl bg-[var(--wk-ink)] p-4 text-[var(--wk-paper)] transition hover:-translate-y-0.5 hover:shadow-[0_16px_40px_rgba(26,21,18,0.2)] sm:p-5"
            >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10">
                    <FicheIcon className="h-6 w-6 text-[var(--wk-accent-2)]" />
                </span>
                <span className="min-w-0 flex-1">
                    <span className="block font-semibold">Déposer une fiche</span>
                    <span className="block text-sm text-white/65">Partage tes synthèses et gagne des points.</span>
                </span>
                <ArrowUpRight className="h-5 w-5 shrink-0 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
            <Link
                href={`/suivi${qs.toString() ? `?${qs}` : ""}#demande`}
                className="group flex items-center gap-4 rounded-3xl border border-[rgba(26,21,18,0.1)] bg-white p-4 transition hover:-translate-y-0.5 hover:border-[var(--wk-accent)] hover:shadow-[0_16px_40px_rgba(26,21,18,0.08)] sm:p-5"
            >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--wk-accent)] text-white">
                    <HeartHandshake className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-[var(--wk-ink)]">Réviser avec un bénévole</span>
                    <span className="block text-sm text-[rgba(26,21,18,0.6)]">Un suivi pour préparer ton examen, rien que pour toi.</span>
                </span>
                <ArrowUpRight className="h-5 w-5 shrink-0 text-[var(--wk-ink)] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
        </div>
    );
}
