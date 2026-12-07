import { hasRole } from "@/lib/userRoles";
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import Quiz from '@/models/Quiz';
import Section from '@/models/Section';
import connectDB from '@/lib/mongodb';
import { escapeRegex } from '@/utils/escapeRegex';

import { revalidateCoursePages } from "@/lib/revalidateCourse";
// GET - Récupérer les quiz avec pagination et filtres
export async function GET(request: NextRequest) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user?.email) {
            return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
        }

        await connectDB();

        const { searchParams } = new URL(request.url);
        const sectionId = searchParams.get('sectionId');
        const lessonId = searchParams.get('lessonId');
        const courseId = searchParams.get('courseId');
        const search = searchParams.get('search') || '';
        const authorId = searchParams.get('authorId') || '';
        const page = parseInt(searchParams.get('page') || '1');
        const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '10', 10) || 10, 1), 200);
        const sortBy = searchParams.get('sortBy') || 'createdAt';
        const sortOrder = searchParams.get('sortOrder') || 'desc';

        let query: any = {};
        if (sectionId) query.sectionId = sectionId;
        if (lessonId) query.lessonId = lessonId;
        if (authorId) query.author = authorId;

        if (search) {
            query.title = { $regex: escapeRegex(search), $options: 'i' };
        }

        // Filtre par cours : récupérer les sections du cours
        if (courseId && !sectionId) {
            const sections = await Section.find({ courseId }).select('_id');
            const sectionIds = sections.map(s => s._id);
            query.sectionId = { $in: sectionIds };
        }

        const skip = (page - 1) * limit;

        const sort: Record<string, 1 | -1> = {};
        sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

        const quizzes = await Quiz.find(query)
            .populate({
                path: 'sectionId',
                select: 'title courseId',
                populate: {
                    path: 'courseId',
                    select: 'title',
                },
            })
            .populate('lessonId', 'title')
            .sort(sort)
            .skip(skip)
            .limit(limit);

        const total = await Quiz.countDocuments(query);
        const totalPages = Math.ceil(total / limit);

        return NextResponse.json({
            quizzes,
            total,
            page,
            totalPages,
        });
    } catch (error) {
        console.error('Erreur lors de la récupération des quiz:', error);
        return NextResponse.json(
            { error: 'Erreur interne du serveur' },
            { status: 500 }
        );
    }
}

// POST - Créer un nouveau quiz
export async function POST(request: NextRequest) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user?.email) {
            return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
        }

        // Vérifier que l'utilisateur a les droits appropriés
        if (!hasRole(session.user, "Admin", "Rédacteur", "Correcteur", "Helpeur")) {
            return NextResponse.json({ error: 'Accès refusé. Seuls les Admins, rédacteurs, correcteurs et helpeurs peuvent créer des quiz.' }, { status: 403 });
        }

        await connectDB();

        const body = await request.json();
        
        // Validation des données
        if (!body.title || !body.questions || body.questions.length === 0) {
            return NextResponse.json(
                { error: 'Titre et questions requis' },
                { status: 400 }
            );
        }

        // Validation des questions
        for (let i = 0; i < body.questions.length; i++) {
            const question = body.questions[i];
            if (!question.question || !question.questionType || !question.point) {
                return NextResponse.json(
                    { error: `Question ${i + 1}: données manquantes` },
                    { status: 400 }
                );
            }

            // Validation selon le type de question
            switch (question.questionType) {
                case 'QCM':
                    if (!question.answers || question.answers.length < 2) {
                        return NextResponse.json(
                            { error: `Question ${i + 1}: QCM nécessite au moins 2 réponses` },
                            { status: 400 }
                        );
                    }
                    if (question.correctAnswer === undefined || question.correctAnswer === null) {
                        return NextResponse.json(
                            { error: `Question ${i + 1}: réponse correcte requise` },
                            { status: 400 }
                        );
                    }
                    // Vérifier que la réponse correcte est valide
                    if (question.correctAnswer < 0 || question.correctAnswer >= question.answers.length) {
                        return NextResponse.json(
                            { error: `Question ${i + 1}: index de réponse correcte invalide` },
                            { status: 400 }
                        );
                    }
                    // Ajouter answerSelectionType si manquant
                    if (!question.answerSelectionType) {
                        question.answerSelectionType = 'single';
                    }
                    break;

                case 'Vrai/Faux':
                    if (question.correctAnswer === undefined || question.correctAnswer === null) {
                        return NextResponse.json(
                            { error: `Question ${i + 1}: réponse correcte requise` },
                            { status: 400 }
                        );
                    }
                    break;

                case 'Réponse courte':
                    if (!question.correctAnswer || question.correctAnswer === undefined || question.correctAnswer === null) {
                        return NextResponse.json(
                            { error: `Question ${i + 1}: réponse correcte requise` },
                            { status: 400 }
                        );
                    }
                    break;

                case 'Classement':
                    if (!question.answers || question.answers.length < 2) {
                        return NextResponse.json(
                            { error: `Question ${i + 1}: Classement nécessite au moins 2 éléments` },
                            { status: 400 }
                        );
                    }
                    if (!question.correctAnswer) {
                        return NextResponse.json(
                            { error: `Question ${i + 1}: ordre correct requis` },
                            { status: 400 }
                        );
                    }
                    if (!question.answerSelectionType) {
                        question.answerSelectionType = 'single';
                    }
                    break;

                case 'Glisser-déposer':
                    if (!question.answers || question.answers.length < 2) {
                        return NextResponse.json(
                            { error: `Question ${i + 1}: Glisser-déposer nécessite au moins 2 éléments` },
                            { status: 400 }
                        );
                    }
                    if (!question.correctAnswer) {
                        return NextResponse.json(
                            { error: `Question ${i + 1}: réponse correcte requise` },
                            { status: 400 }
                        );
                    }
                    if (!question.answerSelectionType) {
                        question.answerSelectionType = 'single';
                    }
                    break;

                case 'Texte à trous':
                    if (!question.correctAnswer) {
                        return NextResponse.json(
                            { error: `Question ${i + 1}: réponse correcte requise` },
                            { status: 400 }
                        );
                    }
                    if (!question.answerSelectionType) {
                        question.answerSelectionType = 'single';
                    }
                    break;

                case 'Slider':
                    if (question.correctAnswer === undefined || question.correctAnswer === null) {
                        return NextResponse.json(
                            { error: `Question ${i + 1}: valeur correcte requise` },
                            { status: 400 }
                        );
                    }
                    if (!question.answerSelectionType) {
                        question.answerSelectionType = 'single';
                    }
                    break;

                case 'Code':
                    if (!question.correctAnswer) {
                        return NextResponse.json(
                            { error: `Question ${i + 1}: réponse correcte requise` },
                            { status: 400 }
                        );
                    }
                    if (!question.answerSelectionType) {
                        question.answerSelectionType = 'single';
                    }
                    break;

                default:
                    return NextResponse.json(
                        { error: `Question ${i + 1}: type de question non supporté` },
                        { status: 400 }
                    );
            }
        }

        const quiz = new Quiz({ ...body, author: session.user.id });
        await quiz.save();

        // 🏆 +5 points si le quiz contient plus de 5 questions (une seule fois par quiz)
        if (body.questions.length > 5) {
            try {
                const { awardPointsOnce } = await import('@/lib/pointsService');
                await awardPointsOnce(session.user.id, 5, 'createQuiz', {
                    quiz: quiz._id.toString(),
                });
            } catch (e) {
                console.error('Erreur attribution points quiz:', (e as any)?.message);
            }
        }

        revalidateCoursePages();
        return NextResponse.json(quiz, { status: 201 });
    } catch (error) {
        console.error('Erreur lors de la création du quiz:', error);
        return NextResponse.json(
            { error: 'Erreur interne du serveur' },
            { status: 500 }
        );
    }
}
