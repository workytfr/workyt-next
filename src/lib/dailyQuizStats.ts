/**
 * Statistiques du quiz du jour, parties jouées sur le site uniquement.
 *
 * Calcul pur, sans base ni réseau : voir scripts/test-daily-quiz-stats.mts.
 *
 * Trois provenances possibles pour une réponse :
 *  - Discord : le bot corrige lui-même et garde ses réponses dans sa propre base,
 *    elles n'arrivent jamais dans DailyQuizAttempt ;
 *  - l'application mobile : même route que le site, mais avec un jeton Bearer ;
 *  - le site : session par cookie.
 */

export type DailyQuizSource = 'site' | 'app';

/**
 * Seule l'application envoie un jeton Bearer. L'en-tête prime sur un éventuel
 * cookie, que le client HTTP du téléphone peut conserver de son côté.
 */
export function quizSourceFromAuthorization(authorization: string | null): DailyQuizSource {
    return authorization?.startsWith('Bearer ') ? 'app' : 'site';
}

/**
 * Premier jour où l'application a pu jouer (ouverture du Bearer sur
 * /api/daily-quiz/play, commit 9c95357). Avant, tout vient du site.
 */
export function appOpeningDay(): Date {
    return new Date(2026, 9, 25);
}

export interface AttemptForStats {
    user: unknown;
    dailyQuiz: unknown;
    date: Date;
    isCorrect: boolean;
    attemptCount?: number;
    /** Absent sur les lignes antérieures au suivi de la provenance. */
    siteAnswerCount?: number;
    siteSolved?: boolean;
}

export interface QuizFigures {
    /** Personnes différentes ayant répondu au moins une fois. */
    players: number;
    /** Toutes les réponses données, nouveaux essais compris. */
    answers: number;
    correct: number;
    wrong: number;
    /** Joueurs ayant trouvé dès leur première réponse. */
    firstTry: number;
    /**
     * Parties dont on ignore si elles viennent du site ou de l'app. Exclues de
     * tous les autres chiffres : à signaler, un 0 seul laisserait croire que
     * personne n'a joué.
     */
    unknownGames: number;
}

export interface DailyQuizStats {
    total: QuizFigures & {
        /** Une personne qui joue trois jours = trois parties. */
        games: number;
    };
    byQuiz: Map<string, QuizFigures>;
}

export const emptyFigures = (): QuizFigures => ({
    players: 0, answers: 0, correct: 0, wrong: 0, firstTry: 0, unknownGames: 0
});

export function computeDailyQuizStats(
    attempts: Iterable<AttemptForStats>,
    appOpening: Date = appOpeningDay()
): DailyQuizStats {
    const users = new Set<string>();
    const byQuiz = new Map<string, QuizFigures>();
    const total = { ...emptyFigures(), games: 0 };

    const figuresOf = (quizId: string): QuizFigures => {
        const figures = byQuiz.get(quizId) ?? emptyFigures();
        byQuiz.set(quizId, figures);
        return figures;
    };

    for (const a of attempts) {
        const allAnswers = a.attemptCount ?? 0;
        if (allAnswers < 1) continue; // chrono lancé, aucune réponse

        let answers: number;
        let solved: boolean;
        if (a.siteAnswerCount != null) {
            answers = a.siteAnswerCount;
            solved = a.siteSolved === true;
        } else if (a.date < appOpening) {
            answers = allAnswers;
            solved = a.isCorrect;
        } else {
            total.unknownGames += 1;
            figuresOf(String(a.dailyQuiz)).unknownGames += 1;
            continue;
        }
        if (answers < 1) continue; // joué uniquement dans l'application

        const correct = solved ? 1 : 0; // la ligne est figée dès la bonne réponse
        const quiz = figuresOf(String(a.dailyQuiz));
        for (const f of [quiz, total]) {
            f.answers += answers;
            f.correct += correct;
            f.wrong += answers - correct;
            if (solved && allAnswers === 1) f.firstTry += 1;
        }
        quiz.players += 1; // une seule ligne par personne et par jour
        total.games += 1;
        users.add(String(a.user));
    }

    total.players = users.size;
    return { total, byQuiz };
}

/**
 * Parts affichées, en % entiers. La seconde complète la première pour que les
 * deux fassent toujours 100. `null` sans réponse : 0 % serait trompeur.
 */
export function answerRates(f: Pick<QuizFigures, 'answers' | 'correct'>): { correct: number; wrong: number } | null {
    if (f.answers === 0) return null;
    const correct = Math.round((f.correct / f.answers) * 100);
    return { correct, wrong: 100 - correct };
}
