import { NextRequest, NextResponse } from "next/server";
import { currentUserId } from "@/lib/bearerUser";
import connectDB from "@/lib/mongodb";
import User, { PROFILE_TYPES } from "@/models/User";
import StudentAcademicProfile from "@/models/StudentAcademicProfile";
import { rateLimit, rateLimitResponse } from "@/lib/rateLimit";

/**
 * Étape 2 de l'inscription : « Dis-nous qui tu es » (profil + parcours scolaire).
 *
 * Proposée une seule fois, juste après la création du compte (formulaire du site)
 * ou à la première connexion (comptes Discord, qui n'ont pas de formulaire).
 * Les comptes créés avant la mise en ligne ne sont jamais sollicités.
 *
 * Authentification : session du site ou jeton Bearer de l'application mobile.
 */

/** Mise en ligne de l'étape : les comptes plus anciens ne la voient pas. */
const ONBOARDING_SINCE = new Date("2026-12-02T00:00:00Z");

/**
 * GET → { needed, usernameToConfirm } : faut-il proposer l'étape profil, et le
 * pseudo deviné d'un compte Discord à confirmer (null sinon) ?
 */
export async function GET() {
    const userId = await currentUserId();
    if (!userId) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });

    await connectDB();
    const user = await User.findById(userId).select("profileType onboardingDoneAt createdAt username usernameToConfirm").lean();
    if (!user) return NextResponse.json({ error: "Utilisateur introuvable" }, { status: 404 });

    const needed =
        !user.onboardingDoneAt &&
        !user.profileType &&
        !!user.createdAt &&
        new Date(user.createdAt) >= ONBOARDING_SINCE;

    return NextResponse.json({ needed, usernameToConfirm: user.usernameToConfirm ? user.username : null });
}

/**
 * POST { profileType?, academicProfile? } : enregistre les réponses.
 * Corps vide = étape passée. Dans tous les cas, l'étape est marquée comme vue.
 */
export async function POST(req: NextRequest) {
    const userId = await currentUserId();
    if (!userId) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });

    const rl = rateLimit(`onboarding:${userId}`, 10, 10 * 60_000);
    if (!rl.success) return rateLimitResponse(rl.retryAfterMs);

    const body = await req.json().catch(() => ({}));
    // Toute valeur inconnue est ignorée : la question reste facultative
    const profileType = (PROFILE_TYPES as readonly string[]).includes(body?.profileType) ? body.profileType : undefined;
    const academic = body?.academicProfile;

    await connectDB();
    await User.updateOne(
        { _id: userId },
        { $set: { onboardingDoneAt: new Date(), ...(profileType ? { profileType } : {}) } }
    );

    // Le parcours scolaire ne concerne que les élèves
    if (
        profileType === "eleve" &&
        typeof academic?.currentGrade === "string" && academic.currentGrade &&
        typeof academic?.cycle === "string" && academic.cycle
    ) {
        try {
            await StudentAcademicProfile.findOneAndUpdate(
                { userId },
                {
                    $set: {
                        userId,
                        currentGrade: academic.currentGrade,
                        cycle: academic.cycle,
                        track: typeof academic.track === "string" ? academic.track : undefined,
                        specialities: Array.isArray(academic.specialities) ? academic.specialities.filter((s: unknown) => typeof s === "string") : [],
                        options: Array.isArray(academic.options) ? academic.options.filter((s: unknown) => typeof s === "string") : [],
                    },
                    // Préférences par défaut seulement à la création : on n'écrase pas un profil existant
                    $setOnInsert: {
                        preferences: {
                            dailyStudyTime: 45,
                            preferredStudyDays: ["monday", "tuesday", "wednesday", "thursday", "friday"],
                            pace: "moderate",
                            reminderEnabled: true,
                        },
                        upcomingExams: [],
                    },
                },
                { upsert: true, runValidators: true }
            );
        } catch (error) {
            // Profil invalide (valeur inconnue…) : le reste est enregistré, l'élève pourra le compléter plus tard
            console.error("Onboarding : profil scolaire non enregistré", error);
            return NextResponse.json({ success: true, academicSaved: false });
        }
    }

    return NextResponse.json({ success: true, academicSaved: profileType === "eleve" && !!academic?.cycle });
}
