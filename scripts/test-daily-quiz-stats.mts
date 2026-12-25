/**
 * Tests du calcul des statistiques du quiz du jour (sans base ni réseau) :
 *     npx tsx scripts/test-daily-quiz-stats.mts
 */
import assert from 'node:assert/strict';
import * as mod from '../src/lib/dailyQuizStats';

const { computeDailyQuizStats, answerRates, quizSourceFromAuthorization } =
    ((mod as any).default ?? mod) as typeof mod;

const recent = new Date(2026, 11, 20);
const row = (user: string, over = {}) => ({
    user, dailyQuiz: 'q1', date: recent, isCorrect: false, attemptCount: 1, ...over
});

// Provenance
assert.equal(quizSourceFromAuthorization(null), 'site');
assert.equal(quizSourceFromAuthorization('Bearer abc'), 'app');

// Rien à compter : pas de faux « 0 % »
assert.equal(answerRates(computeDailyQuizStats([]).total), null);

const s = computeDailyQuizStats([
    row('a', { isCorrect: true, siteAnswerCount: 1, siteSolved: true }), // premier coup
    row('b', { isCorrect: true, attemptCount: 3, siteAnswerCount: 3, siteSolved: true }), // 2 fautes puis juste
    row('c', { attemptCount: 2, siteAnswerCount: 2, siteSolved: false }), // jamais trouvé
    row('d', { attemptCount: 0 }), // chrono lancé, aucune réponse
    row('e', { isCorrect: true, siteAnswerCount: 0, siteSolved: false }), // application seule
    row('f', { isCorrect: true, attemptCount: 2, siteAnswerCount: 1, siteSolved: true }), // faute dans l'app, juste sur le site
    row('g', { isCorrect: true, attemptCount: 2, siteAnswerCount: 1, siteSolved: false }), // faute sur le site, juste dans l'app
    row('h', { isCorrect: true }), // provenance inconnue
    row('a', { dailyQuiz: 'q0', date: new Date(2026, 9, 24), isCorrect: true, attemptCount: 2 }), // avant l'application : site
    row('i', { dailyQuiz: 'q2', date: new Date(2026, 9, 25) }) // jour d'ouverture à l'application : inconnu
]);
assert.deepEqual(s.byQuiz.get('q1'), { players: 5, answers: 8, correct: 3, wrong: 5, firstTry: 1, unknownGames: 1 });
assert.deepEqual(s.byQuiz.get('q0'), { players: 1, answers: 2, correct: 1, wrong: 1, firstTry: 0, unknownGames: 0 });
// Un jour sans autre partie garde la trace des tentatives écartées
assert.deepEqual(s.byQuiz.get('q2'), { players: 0, answers: 0, correct: 0, wrong: 0, firstTry: 0, unknownGames: 1 });
assert.deepEqual(s.total, { players: 5, answers: 10, correct: 4, wrong: 6, firstTry: 1, games: 6, unknownGames: 2 });
assert.deepEqual(answerRates(s.total), { correct: 40, wrong: 60 });
assert.deepEqual(answerRates({ answers: 3, correct: 1 }), { correct: 33, wrong: 67 });

// Une personne qui joue trois jours : 1 joueur, 3 parties
const threeDays = computeDailyQuizStats(['q1', 'q2', 'q3'].map((dailyQuiz) => row('a', { dailyQuiz, siteAnswerCount: 1 })));
assert.equal(threeDays.total.players, 1);
assert.equal(threeDays.total.games, 3);
assert.equal(threeDays.byQuiz.get('q3')?.players, 1);

// Une personne n'ayant que des tentatives inconnues n'est pas comptée comme joueur,
// mais son existence reste signalée ; les parties de l'application, elles, sont connues
const old = computeDailyQuizStats([row('x'), row('y'), row('z', { siteAnswerCount: 0 })]);
assert.equal(old.total.players, 0);
assert.equal(old.total.unknownGames, 2);
assert.equal(answerRates(old.total), null);

console.log('Statistiques du quiz du jour : tous les tests passent');
