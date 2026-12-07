import { DIFFICULTY_LEVELS, difficultyBadge, difficultyConfig } from "@/lib/difficulty";

/** Position 1 à 7 sur l'échelle Workyt (Facile 1 → Élite). 0 si inconnue. */
export const difficultyRank = (level: string) => DIFFICULTY_LEVELS.indexOf(level as never) + 1;

const colorOf = (level: string) => difficultyConfig[level]?.color ?? "#97938e";

/** Icône Workyt du niveau (badges de /public/badge). */
export function DifficultyIcon({ level, size = 28 }: { level: string; size?: number }) {
    return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
            src={difficultyBadge(level)}
            alt=""
            aria-hidden
            width={size}
            height={size}
            className="shrink-0 select-none"
            draggable={false}
        />
    );
}

/**
 * Jauge d'intensité : 7 barres de hauteur croissante, remplies jusqu'au niveau.
 * Lue d'un coup d'œil : Facile 2 remplit 2 barres, Élite les remplit toutes.
 */
export function IntensityGauge({ level, className = "" }: { level: string; className?: string }) {
    const rank = difficultyRank(level);
    const color = colorOf(level);
    return (
        <span
            className={`inline-flex items-end gap-[2px] ${className}`}
            role="img"
            aria-label={`Intensité ${rank} sur ${DIFFICULTY_LEVELS.length}`}
            title={`Intensité ${rank}/${DIFFICULTY_LEVELS.length}`}
        >
            {DIFFICULTY_LEVELS.map((_, i) => (
                <span
                    key={i}
                    className="w-[3px] rounded-full"
                    style={{
                        height: 4 + i * 1.5,
                        background: i < rank ? color : "var(--dash-border)",
                    }}
                />
            ))}
        </span>
    );
}

/** Pastille complète : icône, nom du niveau et jauge d'intensité. */
export default function DifficultyBadge({ level, compact = false }: { level: string; compact?: boolean }) {
    const cfg = difficultyConfig[level];
    return (
        <span
            className="inline-flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-xs font-semibold whitespace-nowrap"
            style={{
                background: cfg?.bg ?? "var(--dash-bg-secondary)",
                borderColor: cfg ? `${cfg.color}33` : "var(--dash-border)",
                color: cfg?.color ?? "var(--dash-text-secondary)",
            }}
        >
            <DifficultyIcon level={level} size={22} />
            <span className="text-[var(--dash-text)]">{level}</span>
            {!compact && <IntensityGauge level={level} />}
        </span>
    );
}

/**
 * Barre de répartition des difficultés (une couleur par niveau, largeur ∝ nombre).
 * Vide → barre grise.
 */
export function DifficultyDistribution({
    counts,
    className = "",
}: {
    counts: Record<string, number>;
    className?: string;
}) {
    const total = DIFFICULTY_LEVELS.reduce((n, l) => n + (counts[l] || 0), 0);
    const label = DIFFICULTY_LEVELS.filter((l) => counts[l])
        .map((l) => `${l} : ${counts[l]}`)
        .join(", ");
    return (
        <span
            className={`flex h-1.5 w-full gap-[2px] overflow-hidden rounded-full bg-[var(--dash-border-light)] ${className}`}
            role="img"
            aria-label={total ? `Répartition — ${label}` : "Aucun exercice"}
            title={total ? label : undefined}
        >
            {total > 0 &&
                DIFFICULTY_LEVELS.map((l) =>
                    counts[l] ? (
                        <span
                            key={l}
                            className="h-full first:rounded-l-full last:rounded-r-full"
                            style={{ flexGrow: counts[l], background: colorOf(l) }}
                        />
                    ) : null
                )}
        </span>
    );
}
