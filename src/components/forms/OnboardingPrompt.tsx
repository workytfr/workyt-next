"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import Foxy from "@/components/foxy/Foxy";
import OnboardingStep from "./OnboardingStep";
import { SIGNUP_POINTS } from "@/lib/signupPoints";

/**
 * Propose l'étape « Dis-nous qui tu es » à la première connexion quand elle n'a
 * pas été vue à l'inscription : comptes Discord (pas de formulaire), ou élève
 * qui a fermé la fenêtre avant de répondre. Une seule vérification par session
 * d'onglet ; fermer la fenêtre vaut « Passer » (on ne la repropose pas).
 */
export default function OnboardingPrompt() {
    const { data: session, status } = useSession();
    const userId = session?.user?.id;
    const [open, setOpen] = useState(false);

    useEffect(() => {
        if (status !== "authenticated" || !userId) return;
        const key = `wk-onboarding-checked:${userId}`;
        try {
            if (sessionStorage.getItem(key)) return;
        } catch {
            // Stockage indisponible (navigation privée…) : on vérifie quand même, l'API tranche
        }
        let alive = true;
        fetch("/api/user/onboarding")
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
                if (!alive) return;
                // Marqué seulement une fois la réponse reçue : un effet annulé (double rendu,
                // session rafraîchie) ne doit pas empêcher la vérification suivante
                try { sessionStorage.setItem(key, "1"); } catch { /* idem */ }
                if (d?.needed) setOpen(true);
            })
            .catch(() => {});
        return () => {
            alive = false;
        };
    }, [status, userId]);

    const close = () => setOpen(false);

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (!next) {
                    // Fermer = passer : enregistré pour ne pas redemander à chaque visite
                    void fetch("/api/user/onboarding", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => {});
                    close();
                }
            }}
        >
            {/* Pas de focus automatique sur la 1re tuile : il ressemblait à une sélection */}
            <DialogContent className="z-[110] sm:max-w-md" overlayClassName="z-[110]" onOpenAutoFocus={(e) => e.preventDefault()}>
                <DialogHeader className="items-center text-center">
                    <Foxy pose="bonjour" size={84} eager />
                    <DialogTitle className="font-serif-display text-2xl font-normal">Bienvenue sur Workyt !</DialogTitle>
                    <DialogDescription>Une dernière question avant de commencer.</DialogDescription>
                    {/* Comptes Discord : ils n'ont pas vu l'écran des points du formulaire */}
                    <span className="wk-reward-pop mt-1 inline-flex items-center gap-2 rounded-full bg-orange-50 px-4 py-1.5 ring-1 ring-orange-200" style={{ animationDelay: "150ms" }}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- petit SVG décoratif */}
                        <img src="/badge/coin.svg" alt="" width={20} height={20} />
                        <span className="font-serif-display text-xl tabular-nums text-orange-600">+{SIGNUP_POINTS}</span>
                        <span className="text-sm font-semibold text-orange-700">points offerts</span>
                    </span>
                </DialogHeader>
                <OnboardingStep title="Tu es… ?" onDone={close} />
            </DialogContent>
        </Dialog>
    );
}
