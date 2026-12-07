import type { Metadata } from "next";
import Link from "next/link";
import dbConnect from "@/lib/mongodb";
import User from "@/models/User";
import Mentorship from "@/models/Mentorship";
import Answer from "@/models/Answer";
import Course from "@/models/Course";
import Revision from "@/models/Revision";
import Quiz from "@/models/Quiz";
import Exercise from "@/models/Exercise";
import { roleFilter } from "@/lib/userRoles";
import { Eyebrow } from "@/components/wk/primitives";

/*
 * Page publique « Impact » : les chiffres clés de l'association, calculés
 * directement dans la base (dossiers de subvention, agrément, partenaires).
 * Aucun chiffre n'est saisi à la main : la page se met à jour toute seule.
 */

export const revalidate = 3600;

export const metadata: Metadata = {
    title: "Notre impact",
    description:
        "Les chiffres clés de Workyt, association d'entraide scolaire gratuite : élèves aidés, suivis bénévoles, questions résolues et ressources publiées.",
    alternates: { canonical: "https://workyt.fr/impact" },
};

const VOLUNTEER_ROLES = ["Helpeur", "Rédacteur", "Correcteur", "Modérateur", "Admin"];

/**
 * Questions d'élèves traitées par les bénévoles sur le serveur Discord, qui n'est
 * pas relié à la base. Valeur comptée à la main : à mettre à jour de temps en temps.
 */
const DISCORD_ANSWERED_QUESTIONS = 400;

/** Instant du calcul (page régénérée toutes les heures) et date d'il y a un an */
function window12Months() {
    const now = new Date();
    return { now, yearAgo: new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000) };
}

export default async function ImpactPage() {
    await dbConnect();
    const { now, yearAgo } = window12Months();

    const [activeMembers, mentoredStudents, answeredQuestions, volunteers, courses, fiches, quizzes, exercises] = await Promise.all([
        User.countDocuments({ lastSeenAt: { $gte: yearAgo } }),
        Mentorship.distinct("student", { mentor: { $ne: null } }).then((s) => s.length),
        Answer.distinct("question").then((q) => q.length),
        User.countDocuments({ ...roleFilter(VOLUNTEER_ROLES), lastSeenAt: { $gte: yearAgo } }),
        Course.countDocuments({ status: "publie" }),
        Revision.countDocuments({}),
        Quiz.countDocuments({}),
        Exercise.countDocuments({}),
    ]);

    const fr = (n: number) => n.toLocaleString("fr-FR");
    const updated = now.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

    const people: [string, string, string][] = [
        [fr(activeMembers), "membres actifs", "venus sur Workyt au cours des 12 derniers mois"],
        [
            `${fr(answeredQuestions + DISCORD_ANSWERED_QUESTIONS)}+`,
            "questions résolues",
            `${fr(answeredQuestions)} sur le forum du site et plus de ${fr(DISCORD_ANSWERED_QUESTIONS)} sur notre serveur Discord, depuis le lancement`,
        ],
        [fr(mentoredStudents), "élèves suivis", "accompagnés en 1-à-1 par un bénévole de l'association"],
        [fr(volunteers), "bénévoles actifs", "Helpeurs, rédacteurs, correcteurs et modérateurs venus dans les 12 derniers mois"],
    ];
    const content: [number, string][] = [
        [courses, "cours publiés"],
        [fiches, "fiches de révision"],
        [quizzes, "quiz"],
        [exercises, "exercices"],
    ];

    return (
        <div className="min-h-screen bg-[var(--wk-paper)] text-[var(--wk-ink)]">
            <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-10 sm:px-6">
                <Eyebrow>Association loi 1901</Eyebrow>
                <h1 className="font-serif-display mt-5 text-[clamp(2.4rem,6vw,4rem)] leading-[0.95]">Notre impact</h1>
                <p className="mt-5 max-w-[60ch] text-lg leading-relaxed text-[rgba(26,21,18,0.7)]">
                    Workyt est gratuit, sans publicité et tenu par des bénévoles. Voici ce que cela représente, en chiffres
                    calculés directement à partir de la plateforme.
                </p>

                <section aria-labelledby="eleves" className="mt-10">
                    <h2 id="eleves" className="font-serif-display text-2xl">Les élèves et les bénévoles</h2>
                    <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                        {people.map(([value, label, detail], i) => (
                            <div
                                key={label}
                                className={`rounded-3xl p-6 ${i === 0 ? "bg-[var(--wk-accent)] text-white" : "border border-[rgba(26,21,18,0.08)] bg-white"}`}
                            >
                                <dt className="sr-only">{label}</dt>
                                <dd>
                                    <span className="font-serif-display block text-[clamp(2.4rem,6vw,3.5rem)] leading-none tabular-nums">{value}</span>
                                    <span className="mt-2 block font-semibold">{label}</span>
                                    <span className={`mt-1 block text-sm ${i === 0 ? "text-white/80" : "text-[rgba(26,21,18,0.6)]"}`}>{detail}</span>
                                </dd>
                            </div>
                        ))}
                    </dl>
                </section>

                <section aria-labelledby="ressources" className="mt-12">
                    <h2 id="ressources" className="font-serif-display text-2xl">Les ressources, en accès libre</h2>
                    <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {content.map(([value, label]) => (
                            <div key={label} className="rounded-2xl border border-[rgba(26,21,18,0.08)] bg-white px-4 py-4">
                                <dt className="sr-only">{label}</dt>
                                <dd>
                                    <span className="font-serif-display block text-3xl leading-none tabular-nums">{fr(value)}</span>
                                    <span className="mt-1.5 block text-sm text-[rgba(26,21,18,0.6)]">{label}</span>
                                </dd>
                            </div>
                        ))}
                    </dl>
                    <p className="mt-4 text-sm text-[rgba(26,21,18,0.65)]">
                        Les cours et les fiches du collège et du lycée sont rattachés aux programmes officiels de l&apos;Éducation nationale.{" "}
                        <Link href="/programmes" className="font-semibold text-[var(--wk-accent)] hover:underline">
                            Voir nos programmes 2026-2027
                        </Link>
                    </p>
                </section>

                <p className="mt-12 border-t border-[rgba(26,21,18,0.08)] pt-5 text-xs text-[rgba(26,21,18,0.55)]">
                    Chiffres calculés automatiquement à partir de la base de Workyt, mis à jour toutes les heures (dernier calcul le{" "}
                    {updated}). Le nombre de questions traitées sur Discord est compté à part. Aucune donnée personnelle n&apos;est publiée : seulement des totaux.
                </p>
            </div>
        </div>
    );
}
