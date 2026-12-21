"use client";

/**
 * Lecteur des fiches Workyt Ultra (.wkt).
 *
 * Une fiche se crée dans l'application Workyt Ultra ; à l'enregistrement, le .wkt
 * emporte un aperçu SVG de chaque page (`web.pages`) où chaque élément porte son
 * type et son cadre. Ici on les rend vivants, ce qu'un PDF ne sait pas faire :
 *  - un clic sur une carte, une frise, un schéma, une formule, une image ou un
 *    programme l'ouvre en grand (cloné depuis la page : rien n'est rechargé) ;
 *  - mode Réviser : les caches « ? » et les mots à trous se révèlent au clic ;
 *  - cartes : chaque région, zone, flèche ou lieu affiche son nom ;
 *  - jeu de la carte : les noms disparaissent, il faut retrouver chaque lieu.
 *
 * Léger par construction : aucune bibliothèque, un seul écouteur par type
 * d'événement (délégation), une bulle déplacée par `transform` sans rendu React,
 * et des transitions CSS (opacity / transform) uniquement.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Check, Copy, Download, Eye, EyeOff, Loader2, Map as MapIcon, Maximize2, RotateCcw, X } from "lucide-react";
import { sanitizeWktSvg, type WktImages } from "./sanitizeWktSvg";
import "./wkt-viewer.css";

interface WktViewerProps {
    proxyUrl: string;
    fileNav: React.ReactNode;
    isFullscreen: boolean;
    toggleFullscreen: () => void;
    onDownload: () => void;
}

/** Ce que le site retient d'un élément, lu dans le .wkt (titre, code source). */
interface ElementInfo {
    title?: string;
    source?: string;
}

type Loaded =
    | { state: "loading" }
    | { state: "error"; message: string }
    | { state: "ready"; pages: SVGSVGElement[]; info: Record<string, ElementInfo> };

type Mode = "lire" | "reviser" | "jeu";

interface Game {
    queue: string[];
    index: number;
    firstTry: number;
    misses: number;
    done: boolean;
}

interface Focus {
    svg: SVGSVGElement;
    label: string;
    ratio: number;
    source?: string;
}

/** Types qu'un clic ouvre en grand. Le texte reste sélectionnable, les décors restent décor. */
const OPENABLE: Record<string, string> = {
    carte: "Carte",
    frise: "Frise chronologique",
    circuit: "Circuit électrique",
    science: "Schéma",
    geometrie: "Figure de géométrie",
    formule: "Formule",
    image: "Image",
    code: "Programme Python",
};
const OPENABLE_SELECTOR = Object.keys(OPENABLE)
    .map((k) => `g[data-wk-kind="${k}"]`)
    .join(",");

const toolBtn =
    "wkt-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--wk-ink)] hover:bg-[var(--wk-paper-2)] disabled:pointer-events-none disabled:opacity-30";
const pill = (on: boolean) =>
    `wkt-press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold ${
        on ? "bg-[var(--wk-ink)] text-[var(--wk-paper)]" : "text-[var(--wk-ink)] hover:bg-[var(--wk-paper-2)]"
    }`;
const barBtn = "wkt-press inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold hover:bg-white";

const GAME_LENGTH = 10;

function shuffle<T>(items: T[]): T[] {
    const a = [...items];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function parseWkt(text: string): Loaded {
    let data: unknown;
    try {
        data = JSON.parse(text);
    } catch {
        return { state: "error", message: "Ce fichier .wkt est abîmé ou n'en est pas un." };
    }
    const doc = data as {
        format?: string;
        kind?: string;
        images?: WktImages;
        pages?: { elements?: { id?: number; kind?: Record<string, unknown> }[] }[];
        web?: { pages?: unknown };
    };
    if (doc?.format !== "workyt-ultra") {
        return { state: "error", message: "Ce fichier n'a pas été créé avec Workyt Ultra." };
    }
    if (doc.kind && doc.kind !== "fiche") {
        return { state: "error", message: "Ce fichier Workyt Ultra n'est pas une fiche de révision : ouvre-le dans l'application." };
    }
    const raw = Array.isArray(doc.web?.pages) ? (doc.web.pages as unknown[]) : null;
    if (!raw || raw.length === 0) {
        return {
            state: "error",
            message:
                "Cette fiche a été enregistrée avec une ancienne version de Workyt Ultra. Rouvre-la dans l'application, enregistre-la, puis dépose-la à nouveau pour la lire ici.",
        };
    }
    const images = doc.images && typeof doc.images === "object" ? doc.images : {};
    const pages = raw
        .slice(0, 60)
        .map((p, i) => (typeof p === "string" ? sanitizeWktSvg(p, images, `wkp${i}`) : null))
        .filter((p): p is SVGSVGElement => p !== null);
    if (pages.length === 0) {
        return { state: "error", message: "Impossible d'afficher les pages de cette fiche." };
    }
    // Titres et code source : affichés comme texte par React (jamais en HTML).
    const info: Record<string, ElementInfo> = {};
    for (const page of Array.isArray(doc.pages) ? doc.pages : []) {
        for (const el of Array.isArray(page?.elements) ? page.elements : []) {
            const k = el?.kind;
            if (!k || el.id === undefined) continue;
            const title = [k.title, k.titre].find((t): t is string => typeof t === "string" && t.trim() !== "");
            const source = k.type === "code" && typeof k.source === "string" ? k.source : undefined;
            if (title || source) info[String(el.id)] = { title: title?.trim().slice(0, 120), source };
        }
    }
    return { state: "ready", pages, info };
}

/** Copie d'un élément de la page, cadrée sur lui, pour la vue agrandie. */
function focusOf(group: SVGGElement, info: Record<string, ElementInfo>): Focus | null {
    const kind = group.dataset.wkKind ?? "";
    const box = (group.dataset.wkBox ?? "").split(" ").map(Number);
    if (!OPENABLE[kind] || box.length !== 4 || box.some((n) => !Number.isFinite(n)) || box[2] <= 0 || box[3] <= 0) {
        return null;
    }
    const pad = 6;
    const [x, y, w, h] = [box[0] - pad, box[1] - pad, box[2] + 2 * pad, box[3] + 2 * pad];
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", `${x} ${y} ${w} ${h}`);
    svg.setAttribute("class", "wkt-focus-svg");
    const copy = group.cloneNode(true) as SVGGElement;
    copy.removeAttribute("tabindex");
    copy.removeAttribute("role");
    copy.removeAttribute("aria-label");
    svg.appendChild(copy);
    const meta = info[group.dataset.wkId ?? ""] ?? {};
    return {
        svg,
        label: meta.title ? `${OPENABLE[kind]} · ${meta.title}` : OPENABLE[kind],
        ratio: w / h,
        source: meta.source,
    };
}

const WktViewer: React.FC<WktViewerProps> = ({ proxyUrl, fileNav, isFullscreen, toggleFullscreen, onDownload }) => {
    const [loaded, setLoaded] = useState<Loaded>({ state: "loading" });
    const [mode, setMode] = useState<Mode>("lire");
    const [revealed, setRevealed] = useState(0);
    const [game, setGame] = useState<Game | null>(null);
    const [feedback, setFeedback] = useState<"good" | "wrong" | null>(null);
    const [focus, setFocus] = useState<Focus | null>(null);
    const [copied, setCopied] = useState(false);
    const viewRef = useRef<HTMLDivElement>(null);
    const pagesRef = useRef<HTMLDivElement>(null);
    const dialogRef = useRef<HTMLDialogElement>(null);
    const focusBoxRef = useRef<HTMLDivElement>(null);
    const tipRef = useRef<HTMLDivElement>(null);
    const focusTipRef = useRef<HTMLDivElement>(null);
    const tipName = useRef("");
    const busy = useRef(false);

    useEffect(() => {
        // Le lecteur est remonté (key) à chaque fichier : l'état démarre en chargement.
        let cancelled = false;
        fetch(proxyUrl)
            .then((res) => {
                if (!res.ok) throw new Error(`Erreur ${res.status}`);
                return res.text();
            })
            .then((text) => {
                if (!cancelled) setLoaded(parseWkt(text));
            })
            .catch(() => {
                if (!cancelled) setLoaded({ state: "error", message: "Impossible de charger la fiche." });
            });
        return () => {
            cancelled = true;
        };
    }, [proxyUrl]);

    // Les pages nettoyées sont insérées telles quelles (nœuds DOM déjà sûrs).
    useEffect(() => {
        const box = pagesRef.current;
        if (!box || loaded.state !== "ready") return;
        box.replaceChildren(
            ...loaded.pages.map((svg, i) => {
                const wrap = document.createElement("div");
                wrap.className = "mx-auto w-full max-w-[860px]";
                wrap.setAttribute("aria-label", `Page ${i + 1} sur ${loaded.pages.length}`);
                wrap.appendChild(svg);
                return wrap;
            })
        );
        // Les éléments qui s'ouvrent en grand sont joignables au clavier.
        box.querySelectorAll<SVGGElement>(OPENABLE_SELECTOR).forEach((g) => {
            const title = loaded.info[g.dataset.wkId ?? ""]?.title;
            g.setAttribute("tabindex", "0");
            g.setAttribute("role", "button");
            g.setAttribute("aria-label", `Agrandir : ${OPENABLE[g.dataset.wkKind ?? ""]}${title ? ` · ${title}` : ""}`);
        });
    }, [loaded]);

    // Vue agrandie : <dialog> natif (couche supérieure, Échap, focus piégé).
    useEffect(() => {
        const dialog = dialogRef.current;
        const box = focusBoxRef.current;
        if (!dialog || !box) return;
        if (focus) {
            box.replaceChildren(focus.svg);
            if (!dialog.open) dialog.showModal();
        } else if (dialog.open) {
            dialog.close();
        }
    }, [focus]);

    const counts = useMemo(() => {
        if (loaded.state !== "ready") return { hidden: 0, places: [] as string[], marked: [] as string[] };
        let hidden = 0;
        const places = new Set<string>();
        const marked = new Set<string>();
        for (const svg of loaded.pages) {
            hidden += svg.querySelectorAll(".wk-cache, .wk-trou").length;
            svg.querySelectorAll<SVGElement>(".wk-lieu").forEach((el) => {
                const name = el.dataset.wkNom?.trim();
                if (!name) return;
                places.add(name);
                if (el.dataset.wkMarque) marked.add(name);
            });
        }
        return { hidden, places: [...places], marked: [...marked] };
    }, [loaded]);

    // Toute la fiche, vue agrandie comprise (elle vit dans le même conteneur).
    const all = useCallback((selector: string) => Array.from(viewRef.current?.querySelectorAll<SVGElement>(selector) ?? []), []);
    const byName = useCallback((name: string) => all(".wk-lieu").filter((el) => el.dataset.wkNom === name), [all]);
    const clearMarks = useCallback(() => {
        all(".is-good, .is-wrong, .is-answer, .is-picked").forEach((el) =>
            el.classList.remove("is-good", "is-wrong", "is-answer", "is-picked")
        );
    }, [all]);

    // ── Bulle du nom des lieux : déplacée par transform, sans rendu React ──
    const activeTip = () => (dialogRef.current?.open ? focusTipRef.current : tipRef.current);
    const showTip = (x: number, y: number, name: string) => {
        const tip = activeTip();
        if (!tip) return;
        if (tipName.current !== name || !tip.classList.contains("is-on")) {
            tip.textContent = name;
            tipName.current = name;
        }
        tip.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, calc(-100% - 12px))`;
        tip.classList.add("is-on");
    };
    const hideTip = () => {
        tipRef.current?.classList.remove("is-on");
        focusTipRef.current?.classList.remove("is-on");
        tipName.current = "";
    };

    const hideAll = useCallback(() => {
        all(".is-revealed").forEach((el) => el.classList.remove("is-revealed"));
        setRevealed(0);
    }, [all]);
    const revealAll = useCallback(() => {
        const items = all(".wk-page .wk-cache, .wk-page .wk-trou");
        items.forEach((el) => el.classList.add("is-revealed"));
        setRevealed(items.length);
    }, [all]);

    const startGame = useCallback(() => {
        clearMarks();
        // Les lieux posés par l'auteur d'abord ; à défaut, les régions du fond de carte.
        const pool = counts.marked.length >= 3 ? counts.marked : counts.places;
        setGame({ queue: shuffle(pool).slice(0, GAME_LENGTH), index: 0, firstTry: 0, misses: 0, done: false });
        setFeedback(null);
        setMode("jeu");
    }, [clearMarks, counts]);

    const switchMode = (next: Mode) => {
        hideTip();
        clearMarks();
        if (next === "jeu") {
            startGame();
            return;
        }
        setGame(null);
        if (next === "reviser") hideAll();
        setMode(next);
    };

    const nextQuestion = useCallback((g: Game, gotIt: boolean) => {
        const after = { ...g, firstTry: g.firstTry + (gotIt && g.misses === 0 ? 1 : 0), misses: 0, index: g.index + 1 };
        after.done = after.index >= after.queue.length;
        setGame(after);
    }, []);

    const answer = (el: SVGElement) => {
        if (!game || game.done || busy.current) return;
        const target = game.queue[game.index];
        if (el.dataset.wkNom === target) {
            byName(target).forEach((x) => x.classList.add("is-good"));
            setFeedback("good");
            busy.current = true;
            window.setTimeout(() => {
                busy.current = false;
                setFeedback(null);
                nextQuestion(game, true);
            }, 650);
            return;
        }
        el.classList.add("is-wrong");
        window.setTimeout(() => el.classList.remove("is-wrong"), 600);
        setFeedback("wrong");
        const misses = game.misses + 1;
        if (misses >= 2) {
            // Deuxième erreur : on montre la bonne réponse avant de passer à la suite.
            byName(target).forEach((x) => x.classList.add("is-answer"));
            busy.current = true;
            window.setTimeout(() => {
                busy.current = false;
                setFeedback(null);
                nextQuestion({ ...game, misses }, false);
            }, 1300);
        } else {
            setGame({ ...game, misses });
        }
    };

    const open = (group: SVGGElement | null) => {
        if (!group || loaded.state !== "ready") return false;
        const f = focusOf(group, loaded.info);
        if (!f) return false;
        hideTip();
        setCopied(false);
        setFocus(f);
        return true;
    };

    const onClick = (e: React.MouseEvent) => {
        const t = e.target as Element;
        const inFocus = !!t.closest("dialog");
        if (inFocus && t === dialogRef.current) {
            // Clic sur le fond : on referme.
            setFocus(null);
            return;
        }
        if (mode === "reviser" && !inFocus) {
            const hidden = t.closest(".wk-cache, .wk-trou");
            if (hidden) {
                hidden.classList.toggle("is-revealed");
                setRevealed(all(".wk-page .is-revealed").length);
                return;
            }
        }
        const place = t.closest<SVGElement>(".wk-lieu");
        if (place && mode === "jeu") {
            answer(place);
            return;
        }
        // Dans la page, un clic ouvre l'élément en grand ; dans la vue agrandie, il nomme le lieu.
        if (!inFocus && open(t.closest<SVGGElement>(OPENABLE_SELECTOR))) return;
        if (!place) {
            hideTip();
            all(".is-picked").forEach((el) => el.classList.remove("is-picked"));
            return;
        }
        all(".is-picked").forEach((el) => el.classList.remove("is-picked"));
        place.classList.add("is-picked");
        showTip(e.clientX, e.clientY, place.dataset.wkNom ?? "");
    };

    const onKeyDown = (e: React.KeyboardEvent) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        const t = e.target as Element;
        if (t.matches?.(OPENABLE_SELECTOR) && open(t as SVGGElement)) e.preventDefault();
    };

    const onMove = (e: React.PointerEvent) => {
        if (mode === "jeu" || e.pointerType === "touch") return;
        const place = (e.target as Element).closest<SVGElement>(".wk-lieu");
        if (place?.dataset.wkNom) showTip(e.clientX, e.clientY, place.dataset.wkNom);
        else if (!all(".is-picked").length) hideTip();
    };

    const copySource = async () => {
        if (!focus?.source) return;
        try {
            await navigator.clipboard.writeText(focus.source);
            setCopied(true);
        } catch {
            setCopied(false);
        }
    };

    const ready = loaded.state === "ready";
    const canGame = counts.places.length >= 2;
    const current = game && !game.done ? game.queue[game.index] : null;

    return (
        <div className="flex h-full flex-col bg-white">
            <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-[rgba(26,21,18,0.08)] bg-white px-2 py-1.5 sm:gap-2 sm:px-3">
                <div className="flex min-w-0 flex-1 items-center gap-1">{fileNav}</div>

                {ready && (counts.hidden > 0 || canGame) && (
                    <div className="flex items-center gap-0.5" role="group" aria-label="Façon de lire la fiche">
                        <button type="button" className={pill(mode === "lire")} onClick={() => switchMode("lire")} aria-pressed={mode === "lire"}>
                            <BookOpen className="h-4 w-4" /> <span className="hidden sm:inline">Lire</span>
                        </button>
                        {counts.hidden > 0 && (
                            <button type="button" className={pill(mode === "reviser")} onClick={() => switchMode("reviser")} aria-pressed={mode === "reviser"} title="Cacher les réponses et les révéler une à une">
                                <EyeOff className="h-4 w-4" /> <span className="hidden sm:inline">Réviser</span>
                            </button>
                        )}
                        {canGame && (
                            <button type="button" className={pill(mode === "jeu")} onClick={() => switchMode("jeu")} aria-pressed={mode === "jeu"} title="Retrouver les lieux sur la carte">
                                <MapIcon className="h-4 w-4" /> <span className="hidden sm:inline">Jeu de la carte</span>
                            </button>
                        )}
                    </div>
                )}

                <span className="mx-1 hidden h-5 w-px bg-[rgba(26,21,18,0.1)] sm:block" />
                <button type="button" onClick={onDownload} className={toolBtn} aria-label="Télécharger le .wkt" title="Télécharger (à ouvrir dans Workyt Ultra)">
                    <Download className="h-4 w-4" />
                </button>
                {isFullscreen ? (
                    <button
                        type="button"
                        onClick={toggleFullscreen}
                        className="wkt-press ml-1 inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--wk-ink)] px-3.5 text-sm font-semibold text-[var(--wk-paper)] hover:bg-black"
                        title="Quitter le plein écran (Échap)"
                    >
                        <X className="h-4 w-4" /> <span className="hidden sm:inline">Fermer</span>
                    </button>
                ) : (
                    <button type="button" onClick={toggleFullscreen} className={toolBtn} aria-label="Plein écran" title="Plein écran">
                        <Maximize2 className="h-4 w-4" />
                    </button>
                )}
            </div>

            {ready && mode === "reviser" && (
                <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[rgba(26,21,18,0.06)] bg-[#fff6ee] px-3 py-2 text-sm">
                    <span className="font-semibold text-[var(--wk-ink)]">Clique sur un cache pour voir la réponse.</span>
                    <span className="tabular-nums text-[rgba(26,21,18,0.6)]">
                        {revealed} / {counts.hidden} révélé{revealed > 1 ? "s" : ""}
                    </span>
                    <span className="flex-1" />
                    <button type="button" onClick={revealAll} className={barBtn}>
                        <Eye className="h-4 w-4" /> Tout révéler
                    </button>
                    <button type="button" onClick={hideAll} className={barBtn}>
                        <RotateCcw className="h-4 w-4" /> Tout recacher
                    </button>
                </div>
            )}

            {ready && mode === "jeu" && game && (
                <div
                    className={`wkt-bar flex shrink-0 flex-wrap items-center gap-2 border-b border-[rgba(26,21,18,0.06)] px-3 py-2 text-sm ${
                        feedback === "good" ? "bg-[#ecf9e5]" : feedback === "wrong" ? "bg-[#fdecec]" : "bg-[#fff6ee]"
                    }`}
                    aria-live="polite"
                >
                    {current ? (
                        <>
                            <span className="text-[rgba(26,21,18,0.6)]">Trouve sur la carte :</span>
                            <span className="font-bold text-[var(--wk-ink)]">{current}</span>
                            {feedback === "wrong" && <span className="text-[#b42318]">Pas là, essaie encore.</span>}
                            {feedback === "good" && (
                                <span className="inline-flex items-center gap-1 text-[#2f7d14]">
                                    <Check className="h-4 w-4" /> Bravo !
                                </span>
                            )}
                            <span className="flex-1" />
                            <span className="tabular-nums text-[rgba(26,21,18,0.6)]">
                                {game.index + 1} / {game.queue.length}
                            </span>
                            <button type="button" onClick={() => { clearMarks(); nextQuestion(game, false); }} className={barBtn}>
                                Passer
                            </button>
                        </>
                    ) : (
                        <>
                            <span className="font-bold text-[var(--wk-ink)]">
                                {game.firstTry} / {game.queue.length} trouvé{game.firstTry > 1 ? "s" : ""} du premier coup
                            </span>
                            <span className="flex-1" />
                            <button type="button" onClick={startGame} className={barBtn}>
                                <RotateCcw className="h-4 w-4" /> Rejouer
                            </button>
                        </>
                    )}
                </div>
            )}

            <div className="relative flex-1 overflow-auto bg-[var(--wk-paper-2)]" onScroll={hideTip}>
                {loaded.state === "loading" && (
                    <div className="flex flex-col items-center justify-center py-20">
                        <Loader2 size={32} className="mb-3 animate-spin text-[var(--wk-accent)]" />
                        <p className="text-sm text-[rgba(26,21,18,0.55)]">Chargement de la fiche…</p>
                    </div>
                )}
                {loaded.state === "error" && (
                    <div className="mx-auto flex max-w-md flex-col items-center justify-center px-4 py-16 text-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/workyt-ultra/wkt-file/wkt-file-icon.svg" alt="" className="mb-4 h-14 w-14 opacity-80" />
                        <p className="mb-4 text-[rgba(26,21,18,0.7)]">{loaded.message}</p>
                        <button type="button" onClick={onDownload} className="wk-btn-orange !py-2 text-sm">
                            <Download size={16} /> Télécharger le fichier
                        </button>
                    </div>
                )}
                {/* Un seul écouteur par événement pour toute la fiche (délégation). */}
                <div
                    ref={viewRef}
                    className={`wkt-view ${mode === "reviser" ? "is-revision" : ""} ${mode === "jeu" ? "is-jeu" : ""} ${ready ? "" : "hidden"}`}
                    onClick={onClick}
                    onKeyDown={onKeyDown}
                    onPointerMove={onMove}
                    onPointerLeave={() => !all(".is-picked").length && hideTip()}
                >
                    <div ref={pagesRef} className="flex flex-col gap-4 p-3 sm:p-5" />

                    <dialog
                        ref={dialogRef}
                        className="wkt-focus"
                        aria-label={focus?.label ?? "Élément agrandi"}
                        // Échap ferme la vue agrandie seulement, pas le plein écran derrière.
                        onKeyDown={(e) => e.key === "Escape" && e.nativeEvent.stopPropagation()}
                        onClose={() => {
                            hideTip();
                            setFocus(null);
                        }}
                    >
                        <div className="wkt-focus-head">
                            <span className="min-w-0 flex-1 truncate font-semibold">{focus?.label}</span>
                            {focus?.source && (
                                <button type="button" onClick={copySource} className={barBtn}>
                                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                                    {copied ? "Copié" : "Copier le code"}
                                </button>
                            )}
                            <button type="button" onClick={() => setFocus(null)} className={toolBtn} aria-label="Fermer" autoFocus>
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <div
                            ref={focusBoxRef}
                            className="wkt-focus-body"
                            style={{ "--wkt-ratio": focus?.ratio ?? 1 } as React.CSSProperties}
                        />
                        <div ref={focusTipRef} className="wkt-tip" role="tooltip" />
                    </dialog>
                </div>
            </div>

            <div ref={tipRef} className="wkt-tip" role="tooltip" />
        </div>
    );
};

export default WktViewer;
