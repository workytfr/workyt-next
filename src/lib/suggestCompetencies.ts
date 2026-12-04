import { normalizeText } from "@/lib/searchQuery";

/**
 * Suggère les compétences du programme qu'une fiche (ou un cours) traite,
 * d'après son titre et son texte. Pas d'IA : on compare les mots qui portent
 * le sens (sans mots vides, au singulier) avec ceux de chaque chapitre et de
 * chaque compétence. Le titre pèse plus lourd que le corps du texte.
 *
 * 1. On classe les chapitres : nom du chapitre et mots-clés de ses compétences.
 * 2. Dans les meilleurs chapitres, on garde les compétences qui ont au moins un
 *    mot en commun avec la fiche (ou toutes, si le chapitre colle fortement).
 */

const STOP = new Set(
    (
        "les des une dans pour par sur avec sans sous vers entre leur leurs cette ces son ses sont est etre avoir fait faire " +
        "plus moins tres tout tous toute toutes comme mais donc car aussi ainsi alors elle elles ils nous vous qui que quoi dont " +
        "chapitre fiche cours lecon revision resume synthese exercice exercices methode notion notions partie definition " +
        "seconde premiere terminale college lycee eme 2nd 2nde 1ere tle bac brevet niveau classe " +
        "savoir connaitre comprendre identifier utiliser realiser expliquer decrire mettre oeuvre maitriser etudier " +
        "distinguer analyser determiner calculer reconnaitre situer construire mobiliser presenter"
    ).split(" ")
);

function stem(w: string): string {
    if (w.length > 4 && /(aux)$/.test(w)) return w.slice(0, -3) + "al";
    if (w.length > 3 && /[sx]$/.test(w)) return w.slice(0, -1);
    return w;
}

export function terms(text: string): string[] {
    return normalizeText(text)
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 4 && !STOP.has(w))
        .map(stem);
}

/** Poids de chaque mot dans la fiche : 3 par apparition dans le titre, 1 dans le texte (plafonné) */
function profile(title: string, body: string): Map<string, number> {
    const m = new Map<string, number>();
    for (const t of terms(title)) m.set(t, (m.get(t) || 0) + 3);
    const counts = new Map<string, number>();
    for (const t of terms(body.slice(0, 8000))) counts.set(t, (counts.get(t) || 0) + 1);
    for (const [t, n] of counts) m.set(t, (m.get(t) || 0) + Math.min(n, 4));
    return m;
}

export interface SuggestNode {
    nodeId: string;
    chapter: string;
    theme?: string;
    skills: { skillId: string; description: string; keywords?: string[] }[];
}

export interface Suggestion {
    skillId: string;
    description: string;
    chapter: string;
    score: number;
}

export function suggestCompetencies(title: string, body: string, nodes: SuggestNode[], max = 6): Suggestion[] {
    const fiche = profile(title, body);
    if (fiche.size === 0 || nodes.length === 0) return [];

    // Mots de chaque chapitre : son nom, puis chaque compétence (texte + mots-clés)
    const prepared = nodes.map((n) => {
        const name = new Set(terms(n.chapter));
        const skills = n.skills.map((s) => ({ s, words: new Set([...terms(s.description), ...(s.keywords || []).flatMap(terms)]) }));
        const all = new Set([...name, ...skills.flatMap((k) => [...k.words])]);
        return { n, name, skills, all };
    });

    // Un mot présent dans beaucoup de chapitres (« guerre ») départage moins
    // qu'un mot rare (« froide ») : pondération par rareté, comme en recherche
    const df = new Map<string, number>();
    for (const p of prepared) for (const w of p.all) df.set(w, (df.get(w) || 0) + 1);
    const N = prepared.length;
    const weigh = (words: Set<string>) => {
        let sum = 0;
        for (const w of words) {
            const f = fiche.get(w);
            if (f) sum += f * Math.log(1 + N / (df.get(w) || 1));
        }
        return sum;
    };

    const chapters = prepared
        .map((p) => {
            const best = Math.max(0, ...p.skills.map((k) => weigh(k.words)));
            return { p, score: weigh(p.name) * 2 + best + weigh(p.all) * 0.3 };
        })
        .filter((c) => c.score >= 4)
        .sort((a, b) => b.score - a.score)
        .slice(0, 2);
    if (chapters.length === 0) return [];
    // Le second chapitre ne reste que s'il est presque aussi pertinent que le premier (70 %)
    const kept = chapters.filter((c, i) => i === 0 || c.score >= chapters[0].score * 0.7);

    const out: Suggestion[] = [];
    for (const { p, score: chapterScore } of kept) {
        // Les compétences qui partagent des mots avec la fiche ; si aucune, mais que
        // le chapitre colle fortement (souvent par son nom), tout le chapitre
        const scored = p.skills.map(({ s, words }) => ({ s, own: weigh(words) }));
        const matching = scored.filter((x) => x.own >= 1.5);
        const chosen = matching.length ? matching : chapterScore >= 15 ? scored : [];
        for (const { s, own } of chosen) out.push({ skillId: s.skillId, description: s.description, chapter: p.n.chapter, score: chapterScore + own });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, max);
}
