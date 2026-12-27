"use client";

import { useEffect } from "react";
import { ChevronDown } from "lucide-react";
import {
    AttentionIcon,
    CalendrierIcon,
    ConseilsMethodesIcon,
    DiplomeIcon,
    ForumAttenteIcon,
    ObjectifIcon,
} from "@/components/ui/WkIcons";
import {
    CHECKIN_INTERVAL_DAYS,
    DEFAULT_MAX_ACTIVE,
    HELP_LINES,
    MAX_GOALS,
    MENTOR_REMINDER_DAYS,
    MENTOR_TIMEOUT_DAYS,
} from "@/lib/mentorship/config";

/**
 * Le parcours d'un suivi, dans l'ordre où le bénévole le vit. Chaque étape
 * dit où cliquer : un nouveau helpeur doit pouvoir s'y retrouver sans
 * demander à quelqu'un.
 */
export const STEPS = [
    {
        icon: ForumAttenteIcon,
        title: "Choisir une demande",
        where: "File d'attente",
        text: "Ouvre une demande pour lire le besoin de l'élève, son objectif et ses disponibilités. Les « Reprise » passent en premier : ces élèves ont déjà changé de bénévole une fois.",
        tip: "« Prendre cette demande » t'engage à répondre sous 3 jours. Rien d'autre.",
    },
    {
        icon: ObjectifIcon,
        title: "Faire connaissance et poser le plan",
        where: "Conversation · onglet Plan",
        text: "Dans ton premier message, présente-toi, reformule ce que tu as compris de son besoin et demande-lui où il en est. Puis note 2 à 4 objectifs concrets dans le Plan.",
        tip: `Un bon objectif se vérifie : « savoir résoudre une équation du 1er degré » plutôt que « progresser en maths ». ${MAX_GOALS} au maximum.`,
    },
    {
        icon: ConseilsMethodesIcon,
        title: "Guider, sans faire à sa place",
        where: "Onglet Ressources · blocs de la conversation",
        text: "Assigne des cours, leçons, exercices ou quiz de Workyt : ils se cochent tout seuls quand l'élève les termine. Dans la conversation, envoie une Méthode étape par étape ou un Indice qu'il découvre en cliquant.",
        tip: "Garde tes explications récurrentes en réponses rapides, tu gagneras du temps à chaque suivi.",
    },
    {
        icon: CalendrierIcon,
        title: "Tenir le rythme",
        where: "Mes suivis",
        text: `Tous les ${CHECKIN_INTERVAL_DAYS} jours, un point d'étape demande à l'élève comment ça avance. Regarde son ressenti et adapte le plan. L'onglet Notes, que lui ne voit pas, te sert de mémoire.`,
        tip: `Rappel au bout de ${MENTOR_REMINDER_DAYS} jours sans réponse de ta part, relais automatique à ${MENTOR_TIMEOUT_DAYS} jours.`,
    },
    {
        icon: DiplomeIcon,
        title: "Conclure, ou passer la main",
        where: "Menu du suivi",
        text: "Objectif atteint ? « Terminer le suivi » et indique l'issue. Plus le temps ? « Passer la main » avec un mot pour le bénévole suivant. Vacances ou examens ? « Mettre en pause » : plus aucune relance.",
        tip: "Passer la main n'est pas un échec : un suivi repris vaut mieux qu'un élève sans réponse.",
    },
] as const;

const SITUATIONS = [
    {
        q: "L'élève ne répond plus",
        a: "Utilise « Relancer par e-mail » dans le menu du suivi (au plus une fois tous les 3 jours, le contenu de vos messages n'y figure jamais). Sans nouvelles après plusieurs relances, termine le suivi avec l'issue « Élève sans nouvelles ».",
    },
    {
        q: "Il me demande de faire son devoir",
        a: "Explique-lui pourquoi tu ne le feras pas, puis découpe le devoir en petites étapes. Envoie la première sous forme de Méthode et laisse-le essayer : un Indice vaut mieux qu'une réponse.",
    },
    {
        q: "Il propose de continuer sur Discord, Insta ou par téléphone",
        a: "Refuse gentiment : tous les échanges restent sur Workyt. C'est ce qui protège l'élève et toi. Si l'élève insiste, signale le suivi.",
    },
    {
        q: "Il confie quelque chose de grave (harcèlement, violences, détresse)",
        a: `Ne gère pas ça seul. Clique sur « Signaler » en haut du suivi pour prévenir la modération et oriente-le vers une ligne d'écoute : ${HELP_LINES.map((h) => h.name).join(", ")}.`,
    },
    {
        q: "Je n'ai plus le temps",
        a: `Mets le suivi en pause si c'est passager, sinon passe la main. Tu peux aussi baisser ton nombre de suivis en parallèle dans « Profil & charte » (${DEFAULT_MAX_ACTIVE} par défaut).`,
    },
];

const MARKS = [
    { value: `${MENTOR_REMINDER_DAYS} j`, label: "pour répondre à l'élève" },
    { value: `${CHECKIN_INTERVAL_DAYS} j`, label: "entre deux points d'étape" },
    { value: `${MENTOR_TIMEOUT_DAYS} j`, label: "sans réponse : le suivi repart en file" },
    { value: String(DEFAULT_MAX_ACTIVE), label: "suivis en parallèle, par défaut" },
];

/** Le guide a été ouvert au moins une fois (coché dans « Pour bien démarrer ») */
export const GUIDE_READ_KEY = "suivis-guide-read";

export default function GuideTab({ goToQueue }: { goToQueue: () => void }) {
    useEffect(() => {
        localStorage.setItem(GUIDE_READ_KEY, "1");
    }, []);

    return (
        <div className="mx-auto max-w-3xl space-y-8">
            <section>
                <h2 className="text-xl font-semibold">Le parcours d&apos;un suivi</h2>
                <p className="mt-1 text-sm text-[var(--dash-text-secondary)]">
                    Cinq étapes, de la demande à la fin du suivi. Cinq minutes de lecture pour ton premier.
                </p>

                <ol className="relative mt-6 space-y-3">
                    {STEPS.map((s, i) => (
                        <li key={s.title} className="dash-card relative flex gap-4 p-5">
                            <div className="flex shrink-0 flex-col items-center">
                                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--dash-accent-light)] text-sm font-semibold tabular-nums text-[var(--dash-accent)]">
                                    {i + 1}
                                </span>
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                    <h3 className="flex items-center gap-2 font-semibold">
                                        <s.icon className="h-5 w-5" />
                                        {s.title}
                                    </h3>
                                    <span className="rounded-full bg-[var(--dash-bg-secondary)] px-2 py-0.5 text-[11px] font-medium text-[var(--dash-text-secondary)]">
                                        {s.where}
                                    </span>
                                </div>
                                <p className="mt-1.5 text-sm leading-relaxed text-[var(--dash-text-secondary)]">{s.text}</p>
                                <p className="mt-2 border-l-2 border-[var(--dash-accent)] pl-3 text-xs leading-relaxed text-[var(--dash-text)]">{s.tip}</p>
                            </div>
                        </li>
                    ))}
                </ol>
            </section>

            <section>
                <h2 className="text-lg font-semibold">Les repères à garder en tête</h2>
                <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
                    {MARKS.map((m) => (
                        <div key={m.label} className="dash-card p-4">
                            <div className="text-2xl font-semibold tabular-nums">{m.value}</div>
                            <div className="mt-0.5 text-xs leading-snug text-[var(--dash-text-tertiary)]">{m.label}</div>
                        </div>
                    ))}
                </div>
            </section>

            <section>
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                    <AttentionIcon className="h-5 w-5" /> Et si…
                </h2>
                <div className="dash-card mt-3 divide-y divide-[var(--dash-border)]">
                    {SITUATIONS.map((s) => (
                        <details key={s.q} className="group">
                            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 text-sm font-medium transition-colors duration-150 hover:bg-[var(--dash-bg-secondary)] [&::-webkit-details-marker]:hidden">
                                {s.q}
                                <ChevronDown className="h-4 w-4 shrink-0 text-[var(--dash-text-tertiary)] transition-transform duration-200 ease-out group-open:rotate-180" />
                            </summary>
                            <p className="px-5 pb-4 text-sm leading-relaxed text-[var(--dash-text-secondary)]">{s.a}</p>
                        </details>
                    ))}
                </div>
            </section>

            <div className="dash-card flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-[var(--dash-text-secondary)]">Prêt ? Des élèves attendent peut-être déjà dans tes matières.</p>
                <button type="button" onClick={goToQueue} className="dash-button dash-button-primary active:scale-[0.97]">
                    Voir la file d&apos;attente
                </button>
            </div>
        </div>
    );
}
