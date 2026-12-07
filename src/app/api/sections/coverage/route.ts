import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { Types } from "mongoose";
import { authOptions } from "@/lib/authOptions";
import connectDB from "@/lib/mongodb";
import Section from "@/models/Section";
import Lesson from "@/models/Lesson";
import Exercise from "@/models/Exercise";
import Quiz from "@/models/Quiz";

/**
 * GET /api/sections/coverage?courseId=…
 *
 * Contenu de chaque section : leçons, exercices (par difficulté) et quiz.
 * Sert au tableau de bord pour repérer les sections encore vides.
 * Sans courseId : seulement le résumé global (pas de liste de sections).
 */
export async function GET(req: NextRequest) {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
        return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
    }

    await connectDB();

    const courseId = new URL(req.url).searchParams.get("courseId") || "";
    if (courseId && !Types.ObjectId.isValid(courseId)) {
        return NextResponse.json({ error: "Cours invalide." }, { status: 400 });
    }

    const sections = await Section.find(courseId ? { courseId } : {})
        .select("_id title order")
        .sort({ order: 1 })
        .lean();
    const sectionIds = sections.map((s) => s._id);
    const match = { sectionId: { $in: sectionIds } };

    const [lessonCounts, exerciseCounts, quizCounts] = await Promise.all([
        Lesson.aggregate([{ $match: match }, { $group: { _id: "$sectionId", n: { $sum: 1 } } }]),
        Exercise.aggregate([
            { $match: match },
            { $group: { _id: { s: "$sectionId", d: "$difficulty" }, n: { $sum: 1 } } },
        ]),
        Quiz.aggregate([{ $match: match }, { $group: { _id: "$sectionId", n: { $sum: 1 } } }]),
    ]);

    const lessons = new Map<string, number>(lessonCounts.map((c) => [String(c._id), c.n]));
    const quizzes = new Map<string, number>(quizCounts.map((c) => [String(c._id), c.n]));
    const exercises = new Map<string, Record<string, number>>();
    for (const c of exerciseCounts) {
        const key = String(c._id.s);
        const byLevel = exercises.get(key) || {};
        byLevel[c._id.d] = (byLevel[c._id.d] || 0) + c.n;
        exercises.set(key, byLevel);
    }

    const rows = sections.map((s) => {
        const id = String(s._id);
        const difficulties = exercises.get(id) || {};
        return {
            _id: id,
            title: s.title,
            order: s.order,
            lessons: lessons.get(id) || 0,
            exercises: Object.values(difficulties).reduce((a, b) => a + b, 0),
            quizzes: quizzes.get(id) || 0,
            difficulties,
        };
    });

    const difficulties: Record<string, number> = {};
    for (const r of rows) {
        for (const [d, n] of Object.entries(r.difficulties)) difficulties[d] = (difficulties[d] || 0) + n;
    }

    return NextResponse.json({
        summary: {
            sections: rows.length,
            lessons: rows.reduce((a, r) => a + r.lessons, 0),
            exercises: rows.reduce((a, r) => a + r.exercises, 0),
            quizzes: rows.reduce((a, r) => a + r.quizzes, 0),
            emptyLessons: rows.filter((r) => r.lessons === 0).length,
            emptyExercises: rows.filter((r) => r.exercises === 0).length,
            emptyQuizzes: rows.filter((r) => r.quizzes === 0).length,
            difficulties,
        },
        sections: courseId ? rows : [],
    });
}
