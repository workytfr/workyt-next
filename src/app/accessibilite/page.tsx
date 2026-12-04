import type { Metadata } from "next";
import { Eyebrow } from "@/components/wk/primitives";

/*
 * Déclaration d'accessibilité (modèle RGAA). Aucun audit n'a encore été
 * réalisé : la déclaration le dit, comme le prévoit le modèle officiel, et
 * sera mise à jour avec les résultats de l'audit.
 */

export const metadata: Metadata = {
    title: "Déclaration d'accessibilité",
    description: "État de conformité de Workyt au référentiel général d'amélioration de l'accessibilité (RGAA) et moyens de nous signaler un problème.",
    alternates: { canonical: "https://workyt.fr/accessibilite" },
};

const DECLARATION_DATE = "4 décembre 2026";

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
    return (
        <section aria-labelledby={id} className="mt-10">
            <h2 id={id} className="font-serif-display text-2xl">{title}</h2>
            <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-[rgba(26,21,18,0.78)]">{children}</div>
        </section>
    );
}

export default function AccessibilitePage() {
    return (
        <div className="min-h-screen bg-[var(--wk-paper)] text-[var(--wk-ink)]">
            <div className="mx-auto w-full max-w-3xl px-4 pb-16 pt-10 sm:px-6">
                <Eyebrow>Accessibilité</Eyebrow>
                <h1 className="font-serif-display mt-5 text-[clamp(2.2rem,5vw,3.25rem)] leading-[1]">Déclaration d&apos;accessibilité</h1>
                <p className="mt-5 text-lg leading-relaxed text-[rgba(26,21,18,0.7)]">
                    L&apos;association Workyt s&apos;engage à rendre son site accessible à toutes et tous, conformément au
                    référentiel général d&apos;amélioration de l&apos;accessibilité (RGAA). Cette déclaration s&apos;applique au site
                    workyt.fr.
                </p>

                <div className="mt-8 rounded-3xl border border-[rgba(26,21,18,0.08)] bg-white p-6">
                    <p className="text-sm font-semibold text-[rgba(26,21,18,0.55)]">État de conformité</p>
                    <p className="font-serif-display mt-1 text-2xl">Non conforme</p>
                    <p className="mt-2 text-sm text-[rgba(26,21,18,0.7)]">
                        Le site n&apos;a pas encore fait l&apos;objet d&apos;un audit de conformité au RGAA. Il ne peut donc pas être déclaré
                        conforme, même partiellement. Un audit est prévu ; cette déclaration sera mise à jour avec ses résultats.
                    </p>
                </div>

                <Section id="deja" title="Ce qui est déjà en place">
                    <ul className="list-disc space-y-1.5 pl-5">
                        <li>La langue des pages est déclarée (français), pour les lecteurs d&apos;écran.</li>
                        <li>Les animations du site sont réduites ou supprimées quand l&apos;appareil demande de limiter les mouvements.</li>
                        <li>Les illustrations porteuses de sens ont un texte alternatif ; les illustrations décoratives sont ignorées par les lecteurs d&apos;écran.</li>
                    </ul>
                </Section>

                <Section id="limites" title="Contenus qui peuvent ne pas être accessibles">
                    <p>Sans audit, la liste ne peut pas être complète. Nous savons déjà que :</p>
                    <ul className="list-disc space-y-1.5 pl-5">
                        <li>les fiches de révision déposées sous forme de PDF ou d&apos;image par les membres peuvent ne pas être lisibles par un lecteur d&apos;écran ;</li>
                        <li>certains graphiques, formules mathématiques et images des cours peuvent ne pas avoir d&apos;équivalent textuel.</li>
                    </ul>
                </Section>

                <Section id="etablissement" title="Établissement de cette déclaration">
                    <p>Cette déclaration a été établie le {DECLARATION_DATE}.</p>
                    <p>Technologies utilisées pour la réalisation du site : HTML, CSS, JavaScript.</p>
                </Section>

                <Section id="contact" title="Retour d'information et contact">
                    <p>
                        Si vous n&apos;arrivez pas à accéder à un contenu ou à un service, écrivez-nous : nous vous répondrons et vous
                        proposerons une alternative accessible (par exemple le contenu sous une autre forme).
                    </p>
                    <p>
                        Courriel :{" "}
                        <a href="mailto:admin@workyt.fr" className="font-semibold text-[var(--wk-ink)] underline decoration-[var(--wk-accent)] underline-offset-2">
                            admin@workyt.fr
                        </a>
                    </p>
                </Section>

                <Section id="recours" title="Voies de recours">
                    <p>
                        Si vous nous avez signalé un défaut d&apos;accessibilité qui vous empêche d&apos;accéder à un contenu ou à un service
                        et que vous n&apos;avez pas obtenu de réponse satisfaisante, vous pouvez saisir le Défenseur des droits :
                    </p>
                    <ul className="list-disc space-y-1.5 pl-5">
                        <li>
                            par le{" "}
                            <a href="https://formulaire.defenseurdesdroits.fr/" className="underline underline-offset-2">formulaire en ligne</a> ;
                        </li>
                        <li>
                            en contactant le{" "}
                            <a href="https://www.defenseurdesdroits.fr/carte-des-delegues" className="underline underline-offset-2">délégué du Défenseur des droits</a>{" "}
                            de votre région ;
                        </li>
                        <li>par courrier, gratuitement et sans affranchissement : Défenseur des droits, Libre réponse 71120, 75342 Paris CEDEX 07.</li>
                    </ul>
                </Section>
            </div>
        </div>
    );
}
