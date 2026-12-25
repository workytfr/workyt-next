import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { hasRole } from '@/lib/userRoles';
import connectDB from '@/lib/mongodb';
import DailyQuiz from '@/models/DailyQuiz';
import DailyQuizAttempt from '@/models/DailyQuizAttempt';
import { normalizeDate } from '@/lib/dailyQuizService';
import { computeDailyQuizStats, emptyFigures, type AttemptForStats } from '@/lib/dailyQuizStats';

export const dynamic = 'force-dynamic';

// Mêmes rôles que la gestion des quiz du jour (/api/daily-quiz)
const AUTHORIZED_ROLES = ['Admin', 'Rédacteur', 'Correcteur', 'Helpeur'];
const PERIODS = [7, 30, 90];

/**
 * GET /api/daily-quiz/stats?days=7|30|90 — parties jouées sur le site, sur les
 * N derniers jours, aujourd'hui compris. Uniquement des totaux : aucun nom ni
 * identifiant de joueur ne sort d'ici.
 */
export async function GET(req: NextRequest) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user?.email) {
            return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
        }
        if (!hasRole(session.user, ...AUTHORIZED_ROLES)) {
            return NextResponse.json({ error: 'Accès refusé' }, { status: 403 });
        }

        const days = Number(new URL(req.url).searchParams.get('days') ?? 30);
        if (!PERIODS.includes(days)) {
            return NextResponse.json({ error: 'Période invalide' }, { status: 400 });
        }

        await connectDB();

        const today = normalizeDate(new Date());
        const from = new Date(today);
        from.setDate(from.getDate() - (days - 1));

        const quizzes = await DailyQuiz.find({ date: { $gte: from, $lte: today } })
            .select('date question')
            .sort({ date: -1 })
            .lean<{ _id: unknown; date: Date; question: string }[]>();

        // Par identifiant de quiz : c'est l'index disponible sur les tentatives
        const attempts = await DailyQuizAttempt.find({
            dailyQuiz: { $in: quizzes.map((q) => q._id) },
            attemptCount: { $gte: 1 }
        })
            .select('user dailyQuiz date isCorrect attemptCount siteAnswerCount siteSolved -_id')
            .lean<AttemptForStats[]>();

        const { total, byQuiz } = computeDailyQuizStats(attempts);

        return NextResponse.json({
            days,
            total,
            quizzes: quizzes.map((q) => ({
                id: String(q._id),
                date: q.date,
                question: q.question,
                ...(byQuiz.get(String(q._id)) ?? emptyFigures())
            }))
        });
    } catch (error) {
        console.error('Erreur GET /api/daily-quiz/stats:', error);
        return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
    }
}
