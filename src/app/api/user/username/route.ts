import { NextRequest, NextResponse } from "next/server";
import { currentUserId } from "@/lib/bearerUser";
import connectDB from "@/lib/mongodb";
import User from "@/models/User";
import { rateLimit, rateLimitResponse } from "@/lib/rateLimit";
import { normalizeUsername, validateUsername } from "@/lib/username";
import { escapeRegex } from "@/utils/escapeRegex";

/**
 * POST { username? } : confirme le pseudo proposé à la création d'un compte
 * Discord (corps vide = « je garde celui-là ») ou le remplace.
 * Dans tous les cas, la question n'est plus reposée.
 *
 * Authentification : session du site ou jeton Bearer de l'application mobile.
 */
export async function POST(req: NextRequest) {
    const userId = await currentUserId();
    if (!userId) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });

    const rl = rateLimit(`username:${userId}`, 20, 10 * 60_000);
    if (!rl.success) return rateLimitResponse(rl.retryAfterMs);

    const body = await req.json().catch(() => ({}));
    await connectDB();

    // Pas de pseudo envoyé : on garde la proposition
    if (typeof body?.username !== "string") {
        await User.updateOne({ _id: userId }, { $set: { usernameToConfirm: false } });
        return NextResponse.json({ success: true });
    }

    const username = normalizeUsername(body.username);
    const validation = validateUsername(username);
    if (!validation.isValid) {
        return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const taken = await User.exists({
        _id: { $ne: userId },
        username: { $regex: `^${escapeRegex(username)}$`, $options: "i" },
    });
    if (taken) {
        const suggestions = await User.generateUsernameSuggestions(username).catch(() => []);
        return NextResponse.json({ error: "Ce pseudo est déjà pris", suggestions }, { status: 409 });
    }

    try {
        // updateOne : save() revaliderait tout le document (voir authOptions)
        await User.updateOne({ _id: userId }, { $set: { username, usernameToConfirm: false } });
    } catch (error: any) {
        // Course avec une autre inscription sur le même pseudo (index unique)
        if (error?.code === 11000) {
            return NextResponse.json({ error: "Ce pseudo est déjà pris" }, { status: 409 });
        }
        throw error;
    }

    return NextResponse.json({ success: true, username });
}
