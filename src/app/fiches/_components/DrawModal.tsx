"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import Whiteboard, { type WhiteboardHandle } from "@/components/whiteboard/Whiteboard";
import { isBoardDoc, type BoardDoc } from "@/components/whiteboard/types";
import { uploadToR2 } from "./uploadToR2";
import { useBackdropDismiss } from "@/hooks/useBackdropDismiss";
import "./draw-modal.css";

type DrawModalProps = {
    open: boolean;
    initialSnapshotUrl?: string | null;
    onClose: () => void;
    insertLabel?: string;
} & (
    | { onSave: (pngUrl: string, snapshotUrl: string) => void; onPng?: never }
    /** Rend l'image directement, sans rien envoyer : pour la joindre à un formulaire. */
    | { onPng: (png: Blob) => void; onSave?: never }
);

/**
 * Tableau blanc Workyt dans une fenêtre : on dessine, puis on insère l'image
 * (PNG) dans la fiche. Le tableau lui-même est enregistré à côté (JSON) pour
 * pouvoir être rouvert.
 */
export default function DrawModal({ open, initialSnapshotUrl, onClose, onSave, onPng, insertLabel = "Insérer le dessin" }: DrawModalProps) {
    const boardRef = useRef<WhiteboardHandle>(null);
    const titleRef = useRef<HTMLHeadingElement>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    // Tableau à rouvrir, chargé depuis son URL
    const [loaded, setLoaded] = useState<{ url: string; doc: BoardDoc | null } | null>(null);
    const ready = !initialSnapshotUrl || loaded?.url === initialSnapshotUrl;
    const initialDoc = initialSnapshotUrl && loaded?.url === initialSnapshotUrl ? loaded.doc : null;

    useEffect(() => {
        if (!open || !initialSnapshotUrl || loaded?.url === initialSnapshotUrl) return;
        let cancelled = false;
        fetch(initialSnapshotUrl)
            .then((r) => r.json())
            // Les anciens dessins (tldraw) ne se rouvrent pas : on repart d'un tableau vide
            .then((snap) => !cancelled && setLoaded({ url: initialSnapshotUrl, doc: isBoardDoc(snap) ? snap : null }))
            .catch(() => !cancelled && setLoaded({ url: initialSnapshotUrl, doc: null }));
        return () => {
            cancelled = true;
        };
    }, [open, initialSnapshotUrl, loaded]);

    // Le clavier entre dans la fenêtre à l'ouverture, et revient au bouton d'origine à la fermeture
    useEffect(() => {
        if (!open) return;
        const opener = document.activeElement as HTMLElement | null;
        titleRef.current?.focus();
        return () => opener?.focus?.();
    }, [open]);

    const close = () => {
        if (busy) return;
        if (boardRef.current && !boardRef.current.isEmpty() && !window.confirm("Fermer sans insérer le dessin ? Il sera perdu.")) return;
        setError(null);
        onClose();
    };

    const handleSave = async () => {
        const board = boardRef.current;
        if (!board) return;
        setBusy(true);
        setError(null);
        try {
            const png = await board.exportPng();
            if (!png) {
                setError("Le tableau est vide : dessine quelque chose d'abord.");
                return;
            }
            if (onPng) {
                onPng(png);
                return;
            }
            const snapBlob = new Blob([JSON.stringify(board.getDoc())], { type: "application/json" });
            const stamp = Date.now();
            const [{ publicUrl: pngUrl }, { publicUrl: snapUrl }] = await Promise.all([
                uploadToR2(png, "draw", `draw-${stamp}.png`),
                uploadToR2(snapBlob, "draw", `draw-${stamp}.json`),
            ]);
            onSave(pngUrl, snapUrl);
        } catch (e) {
            console.error(e);
            setError(e instanceof Error ? e.message : "Erreur d'enregistrement");
        } finally {
            setBusy(false);
        }
    };

    const backdrop = useBackdropDismiss(close, busy);

    if (!open) return null;

    return (
        <div className="fixed inset-x-0 bottom-0 top-[88px] z-40 flex items-stretch justify-center bg-black/40 p-2 sm:top-[96px] sm:p-4" {...backdrop}>
            <div role="dialog" aria-modal="true" aria-labelledby="draw-modal-title" className="draw-modal flex w-full max-w-7xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
                <div className="flex items-center justify-between gap-3 border-b bg-white px-4 py-2">
                    <h2 id="draw-modal-title" ref={titleRef} tabIndex={-1} className="font-semibold outline-none">
                        Tableau blanc
                    </h2>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={handleSave}
                            disabled={busy || !ready}
                            className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full bg-[#1a1512] px-4 text-sm font-semibold text-white transition-transform duration-150 ease-out active:scale-[0.97] disabled:opacity-50"
                        >
                            {busy && <Loader2 size={14} className="animate-spin" />}
                            {busy ? "Envoi…" : insertLabel}
                        </button>
                        <button type="button" onClick={close} disabled={busy} className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-gray-100" aria-label="Fermer">
                            <X size={20} />
                        </button>
                    </div>
                </div>
                {error && <p role="alert" className="border-b bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
                <div className="min-h-0 flex-1">
                    {ready ? (
                        <Whiteboard ref={boardRef} initialDoc={initialDoc} onChange={() => setError(null)} />
                    ) : (
                        <div className="flex h-full items-center justify-center text-sm text-gray-500">
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Chargement du dessin…
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
