import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import dbConnect from "@/lib/mongodb";
import CurriculumNode from "@/models/CurriculumNode";

/**
 * GET /api/curriculum/for-course?courseId=xxx
 * Public : les chapitres du programme officiel qu'un cours traite (rattachés
 * via linkedContent.courses), avec la version et le texte de référence.
 * Sert la mention « Programme officiel 2026-2027 » sur la page du cours.
 */
export async function GET(req: NextRequest) {
    const courseId = new URL(req.url).searchParams.get("courseId");
    if (!courseId || !mongoose.Types.ObjectId.isValid(courseId)) {
        return NextResponse.json({ chapters: [] });
    }
    try {
        await dbConnect();
        const nodes = await CurriculumNode.find({ "linkedContent.courses": new mongoose.Types.ObjectId(courseId) })
            .select("chapter version sourceReference skills.description")
            .lean<any[]>();
        return NextResponse.json(
            {
                version: nodes[0]?.version ?? null,
                sources: [...new Set(nodes.map((n) => n.sourceReference).filter(Boolean))],
                chapters: nodes.map((n) => ({ chapter: n.chapter, skills: (n.skills || []).map((s: any) => s.description) })),
            },
            { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } }
        );
    } catch {
        return NextResponse.json({ chapters: [] }, { status: 500 });
    }
}
