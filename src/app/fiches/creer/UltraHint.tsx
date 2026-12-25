import { ULTRA_RELEASES_URL, ULTRA_STORE_URL } from "@/lib/workytUltra";

/** Bandeau : l'application conseillée pour créer une belle fiche interactive. */
export default function UltraHint() {
    return (
        <aside
            aria-label="Créer une fiche avec Workyt Ultra"
            className="flex flex-col gap-4 rounded-3xl bg-[var(--wk-paper-2)] p-5 sm:flex-row sm:items-center sm:px-6"
        >
            <div className="flex min-w-0 flex-1 items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/workyt-ultra/icone-128.webp" alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-[14px]" />
                <div>
                    <p className="font-semibold">Envie d&apos;une belle fiche interactive&nbsp;?</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-[rgba(26,21,18,0.72)]">
                        Crée-la avec Workyt Ultra : mise en page soignée, cartes interactives et caches à révéler. Gratuit sur
                        Windows et{" "}
                        <a
                            href={ULTRA_RELEASES_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-[var(--wk-ink)] underline underline-offset-2"
                        >
                            Linux
                        </a>
                        .
                    </p>
                </div>
            </div>
            <a
                href={ULTRA_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="ultra-press ultra-press--clair inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border border-[rgba(26,21,18,0.2)] bg-white px-5 text-sm font-semibold"
            >
                Télécharger<span className="sr-only"> Workyt Ultra pour Windows (Microsoft Store, nouvel onglet)</span>
            </a>
        </aside>
    );
}
