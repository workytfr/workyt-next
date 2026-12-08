/**
 * Foxy, la mascotte de Workyt, en illustration (fichiers dans public/foxy/).
 * Chaque pose porte un objet qu'on reconnaît d'un coup d'œil :
 *   bonjour        accueil, inscription
 *   lecture        cours, reprise de lecture
 *   fiche-validee  fiche publiée ou certifiée
 *   reflechit      quiz, chargement, question sans réponse
 *   bravo          bonne réponse, quiz réussi, badge
 *   cherche        recherche, forum, aucun résultat
 *   diplome        cours terminé, certificat, évaluation réussie
 *   serie          série de jours
 *   points         points reçus, récompense
 *   pause          liste vide, rien à afficher
 *   oups           erreur, page introuvable, mauvaise réponse
 * Chaque pose existe aussi dans les skins de la boutique (option `skin`),
 * générés par scripts/build-foxy-skins.mjs et servis depuis le S3 de Youss.
 * Sans hook : utilisable en composant serveur comme client.
 */

export const FOXY_POSES = [
    "bonjour",
    "lecture",
    "fiche-validee",
    "reflechit",
    "bravo",
    "cherche",
    "diplome",
    "serie",
    "points",
    "pause",
    "oups",
] as const;

export type FoxyPose = (typeof FOXY_POSES)[number];

const ALT_POSES: Record<FoxyPose, string> = {
    bonjour: "Foxy fait coucou",
    lecture: "Foxy lit un livre",
    "fiche-validee": "Foxy montre une fiche validée",
    reflechit: "Foxy réfléchit",
    bravo: "Foxy fête sa réussite",
    cherche: "Foxy cherche avec une loupe",
    diplome: "Foxy en diplômé",
    serie: "Foxy tient une flamme",
    points: "Foxy brandit une pièce",
    pause: "Foxy fait une sieste",
    oups: "Foxy est embêté",
};

/** Skins disponibles (sans skin = Foxy classique, servi depuis public/foxy/). */
export const FOXY_SKINS = [
    "tricolore",
    "sable",
    "pasteque",
    "mecha",
    "citrouille",
    "sakura",
    "gamer",
    "costume",
    "pink",
    "wame",
    // Tenues Workyt animées
    "or",
    "arcade",
    "sherif",
    "jarl",
    "sirop",
] as const;

export type FoxySkin = (typeof FOXY_SKINS)[number];

const SKINS_BASE = "https://s3.youss.dev/workyt-learn/public/foxy";

type FoxyScene = { name: string; alt: string };

/** Scènes propres à chaque skin (Foxy des sables qui ramasse du sable, etc.), deux par skin. */
export const FOXY_SKIN_ACTIONS: Record<FoxySkin, readonly [FoxyScene, FoxyScene]> = {
    tricolore: [
        { name: "baguette", alt: "Foxy tricolore en béret avec sa baguette" },
        { name: "croissant", alt: "Foxy tricolore prend son petit-déjeuner : croissant et café" },
    ],
    sable: [
        { name: "ramasse-sable", alt: "Foxy des sables ramasse du sable" },
        { name: "chateau", alt: "Foxy des sables construit un château de sable" },
    ],
    pasteque: [
        { name: "croque", alt: "Foxy pastèque croque une tranche de pastèque" },
        { name: "pasteque-geante", alt: "Foxy pastèque soulève une pastèque géante" },
    ],
    mecha: [
        { name: "repare", alt: "Foxy mécha répare avec une clé" },
        { name: "decolle", alt: "Foxy mécha décolle avec ses réacteurs" },
    ],
    citrouille: [
        { name: "bonbons", alt: "Foxy citrouille récolte des bonbons" },
        { name: "sorciere", alt: "Foxy citrouille en chapeau de sorcière lance un sort" },
    ],
    sakura: [
        { name: "petales", alt: "Foxy sakura attrape des pétales de cerisier" },
        { name: "ombrelle", alt: "Foxy sakura se promène sous une ombrelle" },
    ],
    gamer: [
        { name: "manette", alt: "Foxy gamer joue à la manette" },
        { name: "trophee", alt: "Foxy gamer brandit son trophée" },
    ],
    costume: [
        { name: "presente", alt: "Foxy en costume présente un graphique" },
        { name: "micro", alt: "Foxy en costume chante au micro sur scène" },
    ],
    pink: [
        { name: "chewing-gum", alt: "Foxy Pink fait une bulle de chewing-gum" },
        { name: "glace", alt: "Foxy Pink en lunettes de soleil mange une glace" },
    ],
    wame: [
        { name: "arrose", alt: "Foxy WaMe arrose une plante" },
        { name: "bouquet", alt: "Foxy WaMe offre un bouquet de fleurs" },
    ],
    or: [
        { name: "tresor", alt: "Foxy Or massif ouvre un coffre au trésor" },
        { name: "medaille", alt: "Foxy Or massif fête sa médaille d'or" },
    ],
    arcade: [
        { name: "borne", alt: "Foxy Arcade 8-bit joue sur une borne d'arcade" },
        { name: "piece", alt: "Foxy Arcade 8-bit attrape une pièce pixel" },
    ],
    sherif: [
        { name: "lasso", alt: "Foxy Shérif fait tourner son lasso" },
        { name: "etoile", alt: "Foxy Shérif montre son étoile de shérif" },
    ],
    jarl: [
        { name: "cor", alt: "Foxy Jarl du Nord souffle dans son cor" },
        { name: "bouclier", alt: "Foxy Jarl du Nord avec son bouclier rond" },
    ],
    sirop: [
        { name: "crepes", alt: "Foxy Sirop d'érable avec une pile de crêpes au sirop" },
        { name: "hockey", alt: "Foxy Sirop d'érable joue au hockey" },
    ],
};

/** Adresse d'une scène de skin (null si le skin n'en a pas). */
export function foxyActionSrc(skin: FoxySkin | string | null | undefined, index = 0): string | null {
    const id = skin?.replace(/^skin-/, "") as FoxySkin | undefined;
    const scene = id && id in FOXY_SKIN_ACTIONS ? FOXY_SKIN_ACTIONS[id][index] : undefined;
    return scene ? `${SKINS_BASE}/${id}/${scene.name}.svg` : null;
}

/** Poses qui vont bien à côté d'un indice. */
const HINT_POSES: readonly FoxyPose[] = ["reflechit", "cherche", "lecture", "bonjour", "bravo", "points", "serie"];

/**
 * Tous les Foxy possibles pour un coup de pouce : le classique, ses skins et
 * les scènes de chaque skin. Le choix dépend du texte (même texte = même
 * Foxy), donc identique côté serveur et côté navigateur.
 */
const HINT_POOL: readonly { src: string; alt: string }[] = [
    ...HINT_POSES.map((pose) => ({ src: `/foxy/${pose}.svg`, alt: ALT_POSES[pose] })),
    ...FOXY_SKINS.flatMap((skin) => [
        ...HINT_POSES.map((pose) => ({ src: `${SKINS_BASE}/${skin}/${pose}.svg`, alt: ALT_POSES[pose] })),
        ...FOXY_SKIN_ACTIONS[skin].map((scene) => ({ src: `${SKINS_BASE}/${skin}/${scene.name}.svg`, alt: scene.alt })),
    ]),
];

export function foxyForText(text: string): { src: string; alt: string } {
    // FNV-1a : rapide, stable, bien réparti
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
    return HINT_POOL[(h >>> 0) % HINT_POOL.length];
}

/** Adresse de l'illustration ; accepte aussi un identifiant d'avatar (« skin-mecha »). */
export function foxySrc(pose: FoxyPose, skin?: FoxySkin | string | null): string {
    const id = skin?.replace(/^skin-/, "");
    return id && (FOXY_SKINS as readonly string[]).includes(id) ? `${SKINS_BASE}/${id}/${pose}.svg` : `/foxy/${pose}.svg`;
}


export default function Foxy({
    pose,
    skin,
    size = 160,
    className = "",
    decorative = true,
    eager = false,
}: {
    pose: FoxyPose;
    /** Skin de la boutique (« mecha » ou « skin-mecha ») ; Foxy classique sinon. */
    skin?: FoxySkin | string | null;
    /** Largeur en pixels (la hauteur suit). */
    size?: number;
    className?: string;
    /** true quand le texte autour dit déjà tout (alt vide). */
    decorative?: boolean;
    /** true quand Foxy est visible dès l'arrivée sur la page (pas de chargement différé). */
    eager?: boolean;
}) {
    return (
        // eslint-disable-next-line @next/next/no-img-element -- SVG statique, pas d'optimisation utile
        <img
            src={foxySrc(pose, skin)}
            alt={decorative ? "" : ALT_POSES[pose]}
            width={size}
            height={Math.round((size * 258) / 252)}
            loading={eager ? "eager" : "lazy"}
            draggable={false}
            className={`select-none ${className}`}
        />
    );
}
