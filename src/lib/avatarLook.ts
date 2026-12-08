import { blobatar } from "blobatar";
import { _layout, _marks } from "blobatar/internal";

/**
 * Accessoires de l'avatar Blobatar (boutique de gemmes).
 *
 * Chaque accessoire est un calque SVG posé par-dessus le blobatar, calé
 * sur le vrai contour de la tête (`_marks`) et la position des yeux (`_layout`).
 * Ce sont des API internes de blobatar : la version est figée dans package.json, et
 * toute montée de version doit être revérifiée sur les 10 silhouettes.
 */

export type AccessorySlot = "color" | "skin" | "hair" | "hat" | "glasses" | "face" | "mark" | "item";

/** Accessoire équipé par emplacement (id du catalogue, ou vide). */
export type AvatarLook = Partial<Record<AccessorySlot, string>>;

export type Rarity = "common" | "rare" | "epic" | "legendary";

export interface AvatarAccessory {
    id: string;
    slot: AccessorySlot;
    label: string;
    price: number;
    rarity: Rarity;
    /** Couleurs : teinte imposée au blobatar (degrés). */
    hue?: number;
    /** Série Partenaires : nom du partenaire, affiché en boutique. */
    partner?: string;
}

export const ACCESSORY_SLOTS: { slot: AccessorySlot; label: string }[] = [
    { slot: "color", label: "Couleur" },
    { slot: "skin", label: "Tenue Foxy" },
    { slot: "hair", label: "Coiffure" },
    { slot: "hat", label: "Chapeau" },
    { slot: "glasses", label: "Lunettes" },
    { slot: "face", label: "Visage" },
    { slot: "mark", label: "Tatouage & piercing" },
    { slot: "item", label: "Objet" },
];

/**
 * Prix (gemmes ; 100 points = 1 gemme, un élève actif gagne environ 1 gemme par jour) :
 * - commun 3 à 5 : petit détail, quelques jours d'activité ;
 * - rare 8 à 12 : accessoire visible, une à deux semaines ;
 * - épique 20 à 25 : pièce marquante, trois semaines ;
 * - légendaire 40 : un bon mois, comme les contours légendaires.
 * Série Partenaires : prix d'appel fixe de 5, pour faire découvrir nos partenaires.
 */
export const AVATAR_ACCESSORIES: AvatarAccessory[] = [
    { id: "color-orange", slot: "color", label: "Orange Workyt", price: 5, rarity: "common", hue: 50 },
    { id: "color-miel", slot: "color", label: "Miel", price: 5, rarity: "common", hue: 75 },
    { id: "color-menthe", slot: "color", label: "Menthe", price: 5, rarity: "common", hue: 160 },
    { id: "color-ciel", slot: "color", label: "Ciel", price: 5, rarity: "common", hue: 250 },
    { id: "color-lilas", slot: "color", label: "Lilas", price: 5, rarity: "common", hue: 320 },
    { id: "color-bonbon", slot: "color", label: "Bonbon", price: 5, rarity: "common", hue: 345 },

    { id: "hair-meche", slot: "hair", label: "Mèche rebelle", price: 5, rarity: "common" },
    { id: "hair-pics", slot: "hair", label: "Coupe en pics", price: 10, rarity: "rare" },
    { id: "hair-chignon", slot: "hair", label: "Chignon", price: 10, rarity: "rare" },

    { id: "hat-casquette", slot: "hat", label: "Casquette Workyt", price: 12, rarity: "rare" },
    { id: "hat-bonnet", slot: "hat", label: "Bonnet à pompon", price: 10, rarity: "rare" },
    { id: "hat-toque", slot: "hat", label: "Toque de diplômé", price: 22, rarity: "epic" },
    { id: "hat-couronne", slot: "hat", label: "Couronne", price: 40, rarity: "legendary" },

    { id: "glasses-rondes", slot: "glasses", label: "Lunettes rondes", price: 5, rarity: "common" },
    { id: "glasses-carrees", slot: "glasses", label: "Lunettes carrées", price: 5, rarity: "common" },
    { id: "glasses-soleil", slot: "glasses", label: "Lunettes de soleil", price: 10, rarity: "rare" },

    { id: "face-moustache", slot: "face", label: "Moustache", price: 5, rarity: "common" },
    { id: "face-bouc", slot: "face", label: "Bouc", price: 5, rarity: "common" },
    { id: "face-barbe", slot: "face", label: "Barbe", price: 10, rarity: "rare" },

    { id: "mark-anneau", slot: "mark", label: "Piercing anneau", price: 5, rarity: "common" },
    { id: "mark-sourcil", slot: "mark", label: "Piercing sourcil", price: 5, rarity: "common" },
    { id: "mark-etoile", slot: "mark", label: "Tatouage étoile", price: 8, rarity: "rare" },
    { id: "mark-eclair", slot: "mark", label: "Tatouage éclair", price: 10, rarity: "rare" },

    // Accessoires légers : petits, discrets et pas chers
    { id: "hat-pousse", slot: "hat", label: "Pousse de révision", price: 4, rarity: "common" },
    { id: "hat-noeud", slot: "hat", label: "Nœud orange", price: 4, rarity: "common" },
    { id: "hat-antenne", slot: "hat", label: "Antenne", price: 4, rarity: "common" },
    { id: "hat-noel", slot: "hat", label: "Bonnet de Noël", price: 12, rarity: "rare" },
    { id: "glasses-monocle", slot: "glasses", label: "Monocle", price: 12, rarity: "rare" },
    { id: "face-joues", slot: "face", label: "Joues roses", price: 3, rarity: "common" },
    { id: "face-rousseur", slot: "face", label: "Taches de rousseur", price: 3, rarity: "common" },
    { id: "face-pansement", slot: "face", label: "Pansement", price: 3, rarity: "common" },
    { id: "mark-coeur", slot: "mark", label: "Tatouage cœur", price: 4, rarity: "common" },
    { id: "mark-grain", slot: "mark", label: "Grain de beauté", price: 3, rarity: "common" },
    { id: "item-crayon", slot: "item", label: "Crayon Workyt", price: 4, rarity: "common" },
    { id: "item-livre", slot: "item", label: "Livre de cours", price: 5, rarity: "common" },
    { id: "item-bulle", slot: "item", label: "Bulle du forum", price: 5, rarity: "common" },
    { id: "item-champignon", slot: "item", label: "Champignon", price: 10, rarity: "rare" },
    { id: "item-braise", slot: "item", label: "Braise", price: 22, rarity: "epic" },

    // Série Partenaires : un accessoire aux couleurs de chaque partenaire
    { id: "hat-casque-lmdpc", slot: "hat", label: "Casque gamer", price: 5, rarity: "rare", partner: "Le Monde du PC" },
    { id: "hat-hachimaki-yumego", slot: "hat", label: "Bandeau hachimaki", price: 5, rarity: "rare", partner: "YumeGo" },
    { id: "item-mallette-stagey", slot: "item", label: "Mallette de stage", price: 5, rarity: "rare", partner: "Stagey" },
    { id: "item-laptop-learnhouse", slot: "item", label: "Ordi de cours", price: 5, rarity: "rare", partner: "LearnHouse" },
    { id: "item-carte-mde", slot: "item", label: "Carte étudiante", price: 5, rarity: "rare", partner: "La Maison des étudiants" },

    // Tenues Foxy : l'avatar devient un renard aux couleurs d'un Foxy
    { id: "skin-foxy", slot: "skin", label: "Foxy classique", price: 12, rarity: "rare" },
    { id: "skin-citrouille", slot: "skin", label: "Foxy citrouille", price: 15, rarity: "rare" },
    { id: "skin-pasteque", slot: "skin", label: "Foxy pastèque", price: 15, rarity: "rare" },
    { id: "skin-tricolore", slot: "skin", label: "Foxy tricolore", price: 20, rarity: "epic" },
    { id: "skin-mecha", slot: "skin", label: "Foxy mécha", price: 25, rarity: "epic" },
    { id: "skin-sable", slot: "skin", label: "Foxy des sables", price: 35, rarity: "epic" },
    { id: "skin-pink", slot: "skin", label: "Foxy Pink", price: 15, rarity: "rare" },
    { id: "skin-wame", slot: "skin", label: "Foxy WaMe", price: 15, rarity: "rare" },
    { id: "skin-sakura", slot: "skin", label: "Foxy sakura", price: 5, rarity: "rare", partner: "YumeGo" },
    { id: "skin-gamer", slot: "skin", label: "Foxy gamer", price: 5, rarity: "rare", partner: "Le Monde du PC" },
    { id: "skin-costume", slot: "skin", label: "Foxy en costume", price: 5, rarity: "rare", partner: "Stagey" },

    // Tenues Workyt animées
    { id: "skin-sirop", slot: "skin", label: "Foxy Sirop d'érable", price: 30, rarity: "epic" },
    { id: "skin-sherif", slot: "skin", label: "Foxy Shérif", price: 30, rarity: "epic" },
    { id: "skin-arcade", slot: "skin", label: "Foxy Arcade 8-bit", price: 35, rarity: "epic" },
    { id: "skin-jarl", slot: "skin", label: "Foxy Jarl du Nord", price: 40, rarity: "legendary" },
    { id: "skin-or", slot: "skin", label: "Foxy Or massif", price: 60, rarity: "legendary" },
];

const BY_ID = new Map(AVATAR_ACCESSORIES.map((a) => [a.id, a]));

export function getAccessory(id: string | null | undefined): AvatarAccessory | undefined {
    return id ? BY_ID.get(id) : undefined;
}

/** Ne garde que les accessoires connus, chacun dans son bon emplacement. */
export function sanitizeLook(look: unknown): AvatarLook {
    const out: AvatarLook = {};
    if (!look || typeof look !== "object") return out;
    for (const { slot } of ACCESSORY_SLOTS) {
        const id = (look as Record<string, unknown>)[slot];
        if (typeof id === "string" && BY_ID.get(id)?.slot === slot) out[slot] = id;
    }
    return out;
}

// Palette Workyt (voir globals.css et les badges de public/badge)
const INK = "#1a1512";
const INK_SOFT = "#3a2e27";
const ORANGE = "#ff6a1a";
const ORANGE_DARK = "#d9500b";
const AMBER = "#ffb547";
const AMBER_LIGHT = "#ffd36b";
const AMBER_DARK = "#ef8a1c";
const SKY = "#5fb4e3";
const SKY_DARK = "#3f97c9";
const SKY_LIGHT = "#8fd0f0";
const VIOLET = "#9b4dea";
const CREAM = "#fff3e2";
const CREAM_DARK = "#ecd6b6";
const PAPER = "#fdfaf4";

/** Luminance relative approximative d'une couleur #rrggbb. */
function luminance(hex: string): number {
    const n = Number.parseInt(hex.slice(1), 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

type Pt = [number, number];

/* ─────────────── Silhouette réelle de la tête ───────────────
 * Les accessoires se calent sur le vrai contour (triangle, nuage, soleil…),
 * pas sur une ellipse : on échantillonne les tracés du corps renvoyés par
 * `_marks` (tout sauf les yeux, qui viennent en dernier).
 */

/** Points d'un tracé SVG absolu (M L H V Q C Z), environ un point par unité. */
function samplePath(d: string): Pt[] | null {
    const tokens = d.match(/[A-Za-z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g);
    if (!tokens) return null;
    const pts: Pt[] = [];
    let i = 0;
    let cmd = "";
    let cur: Pt = [0, 0];
    let start: Pt = [0, 0];
    const num = () => Number(tokens[i++]);
    const line = (to: Pt) => {
        const n = Math.max(1, Math.ceil(Math.hypot(to[0] - cur[0], to[1] - cur[1])));
        for (let k = 1; k <= n; k++) pts.push([cur[0] + ((to[0] - cur[0]) * k) / n, cur[1] + ((to[1] - cur[1]) * k) / n]);
        cur = to;
    };
    while (i < tokens.length) {
        if (/[A-Za-z]/.test(tokens[i])) cmd = tokens[i++];
        if (cmd !== cmd.toUpperCase()) return null; // relatif : non utilisé par blobatar
        if (cmd === "M") {
            cur = [num(), num()];
            start = cur;
            pts.push(cur);
            cmd = "L";
        } else if (cmd === "L") line([num(), num()]);
        else if (cmd === "H") line([num(), cur[1]]);
        else if (cmd === "V") line([cur[0], num()]);
        else if (cmd === "Q" || cmd === "C") {
            const c = cmd === "Q" ? [cur, [num(), num()], [num(), num()]] : [cur, [num(), num()], [num(), num()], [num(), num()]];
            const end = c[c.length - 1] as Pt;
            const n = Math.max(4, Math.ceil(Math.hypot(end[0] - cur[0], end[1] - cur[1]) * 1.3));
            for (let k = 1; k <= n; k++) {
                const t = k / n;
                let p = c as Pt[];
                while (p.length > 1) p = p.slice(1).map((q, j) => [p[j][0] + (q[0] - p[j][0]) * t, p[j][1] + (q[1] - p[j][1]) * t] as Pt);
                pts.push(p[0]);
            }
            cur = end;
        } else if (cmd === "Z") {
            line(start);
            cmd = "";
        } else return null;
    }
    return pts;
}

type Silhouette = { pts: Pt[]; clip: string; eyes: string };

function silhouette(seed: string, opts: { hue?: number }, eyeCount: number): Silhouette | null {
    const marks = _marks(seed, opts).marks;
    const body = marks.slice(0, Math.max(0, marks.length - eyeCount));
    const pts: Pt[] = [];
    let clip = "";
    for (const m of body as Array<{ kind: string; d?: string; cx?: number; cy?: number; r?: number }>) {
        if (m.kind === "path" && m.d) {
            const p = samplePath(m.d);
            if (!p) return null;
            pts.push(...p);
            clip += `<path d="${m.d}"/>`;
        } else if (m.kind === "circle" && m.cx !== undefined && m.cy !== undefined && m.r !== undefined) {
            for (let k = 0; k < 64; k++) {
                const a = (k / 64) * Math.PI * 2;
                pts.push([m.cx + Math.cos(a) * m.r, m.cy + Math.sin(a) * m.r]);
            }
            clip += `<circle cx="${m.cx}" cy="${m.cy}" r="${m.r}"/>`;
        } else return null;
    }
    // Yeux, pour pouvoir les redessiner par-dessus une tenue
    const eyes = (marks.slice(body.length) as Array<{ kind: string; d?: string; cx?: number; cy?: number; r?: number }>)
        .map((m) => (m.kind === "path" && m.d ? `<path d="${m.d}"/>` : m.kind === "circle" ? `<circle cx="${m.cx}" cy="${m.cy}" r="${m.r}"/>` : ""))
        .join("");
    return pts.length ? { pts, clip, eyes } : null;
}

type Geometry = {
    cx: number;
    rx: number;
    ry: number;
    cy: number;
    /** Échelle des petits accessoires (dessinés pour une tête de rayon 32). */
    s: number;
    eyes: { cx: number; cy: number; rx: number; ry: number }[];
    eyeBottom: number;
    mouthX: number;
    mouthY: number;
    /** Encre sur tête claire, papier sur tête foncée. */
    line: string;
    hair: string;
    hairShade: string;
    head: string;
    pts: Pt[];
    clipId: string;
    clip: string;
    /** Formes des yeux (sans couleur), à redessiner au-dessus d'une tenue. */
    eyeShapes: string;
    /** Point le plus haut de la tête autour de x (± demi-largeur). */
    crown: (x: number, half: number) => number;
    /** Bords gauche/droit de la tête à la hauteur y. */
    span: (y: number) => [number, number];
    /** Le point (x,y) est dans la tête, avec une marge. */
    inside: (x: number, y: number, margin: number) => boolean;
};

function hashId(seed: string): string {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
    return `wkc${(h >>> 0).toString(36)}`;
}

function geometry(seed: string, opts: { hue?: number }): Geometry {
    const { body, eyes: rawEyes, palette } = _layout(seed, opts);
    const head = palette.head ?? PAPER;
    const dark = luminance(head) < 0.25;
    const eyes = [...rawEyes].sort((a, b) => a.cx - b.cx);
    const eyeBottom = Math.max(...eyes.map((e) => e.cy + e.ry));
    const mouthX = eyes.reduce((sum, e) => sum + e.cx, 0) / eyes.length;
    const mouthY = Math.min(eyeBottom + 5, body.cy + body.ry * 0.7 - 3);

    const sil = silhouette(seed, opts, rawEyes.length);
    // Repli : l'ellipse englobante, si un tracé n'est pas lisible
    const pts: Pt[] =
        sil?.pts ??
        Array.from({ length: 96 }, (_, k) => {
            const a = (k / 96) * Math.PI * 2;
            return [body.cx + Math.cos(a) * body.rx, body.cy + Math.sin(a) * body.ry] as Pt;
        });
    const clip = sil?.clip ?? `<ellipse cx="${body.cx}" cy="${body.cy}" rx="${body.rx}" ry="${body.ry}"/>`;

    const crown = (x: number, half: number) => {
        let top = Infinity;
        for (const [px, py] of pts) if (Math.abs(px - x) <= half && py < top) top = py;
        return Number.isFinite(top) ? top : body.cy - body.ry;
    };
    const span = (y: number): [number, number] => {
        let l = Infinity;
        let r = -Infinity;
        for (let band = 0.8; band <= 4 && l === Infinity; band *= 2) {
            for (const [px, py] of pts) {
                if (Math.abs(py - y) <= band) {
                    if (px < l) l = px;
                    if (px > r) r = px;
                }
            }
        }
        return l === Infinity ? [body.cx - body.rx, body.cx + body.rx] : [l, r];
    };
    const inside = (x: number, y: number, margin: number) => {
        const [l, r] = span(y);
        if (x < l + margin || x > r - margin) return false;
        let lo = -Infinity;
        for (const [px, py] of pts) if (Math.abs(px - x) <= 1.5 && py > lo) lo = py;
        return y < lo - margin && y > crown(x, 1.5) + margin;
    };

    return {
        cx: body.cx,
        rx: body.rx,
        ry: body.ry,
        cy: body.cy,
        s: Math.max(0.7, Math.min(1.25, body.rx / 32)),
        eyes,
        eyeBottom,
        mouthX,
        mouthY,
        line: dark ? PAPER : INK,
        hair: dark ? "#d9a06a" : "#3a2618",
        hairShade: dark ? "#b97f4c" : "#24170e",
        head,
        pts,
        clipId: hashId(seed),
        clip,
        eyeShapes:
            sil?.eyes ||
            eyes.map((e) => `<ellipse cx="${e.cx}" cy="${e.cy}" rx="${e.rx}" ry="${e.ry}"/>`).join(""),
        crown,
        span,
        inside,
    };
}

/** Un calque : son SVG, s'il doit rester dans la tête, et ses points extrêmes (cadrage). */
type Layer = {
    svg: string;
    /** Tout le calque est découpé à la forme de la tête. */
    clip?: boolean;
    /** Partie découpée à la forme de la tête, dessinée sous `svg`. */
    inside?: string;
    /** Dessiné sous `inside` : la tête en recouvre ce qui la chevauche. */
    under?: string;
    pts?: Pt[];
};

const f = (n: number) => (Math.round(n * 100) / 100).toString();

/** Place un dessin conçu autour de (0,0) au point (x,y), à l'échelle k. */
function place(x: number, y: number, k: number, inner: string, local: Pt[] = []): Layer {
    return {
        svg: `<g transform="translate(${f(x)} ${f(y)}) scale(${k.toFixed(3)})">${inner}</g>`,
        pts: local.map(([a, b]) => [x + a * k, y + b * k] as Pt),
    };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const shine = (d: string, w = 2.6, o = 0.55) =>
    `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${o}" stroke-width="${w}" stroke-linecap="round"/>`;

/**
 * Chapeau : le bord se pose un peu sous le sommet réel de la tête (`sink`) et
 * prend la largeur de la tête à cette hauteur. Sur un triangle, petit chapeau
 * perché sur la pointe ; sur une gélule ou un nuage, chapeau large.
 */
function hatAnchor(g: Geometry, sink: number, design: number) {
    const top = g.crown(g.cx, g.rx * 0.35);
    const y = top + sink * g.s;
    const [l, r] = g.span(y);
    const k = clamp((r - l) / design, 0.6, 1.3);
    return { x: (l + r) / 2, y, k };
}

const GREEN = "#5db863";
const GREEN_DARK = "#3f9a4a";
const RED = "#e23b32";
const RED_DARK = "#b92a23";
const PINK = "#ff7a8c";

/** Petit objet planté sur le sommet (pousse, antenne) : taille fixe, pas la largeur de la tête. */
function crownPoint(g: Geometry, dx = 0) {
    const x = g.cx + dx;
    return { x, y: g.crown(x, g.rx * 0.15) + 2 };
}

// Couleurs des partenaires (logos de public/)
const LMDPC = "#262a33";
const LMDPC_LIGHT = "#3b404c";
const YUMEGO = "#dc584e";
const STAGEY = "#569dff";
const STAGEY_DARK = "#3d7fe0";
const MDE = "#00b5ae";
const MDE_DARK = "#00968f";

const HATS: Record<string, (g: Geometry) => Layer> = {
    // Le Monde du PC : arceau qui suit le sommet, écouteurs aux bords réels de la tête
    "hat-casque-lmdpc": (g) => {
        const e = g.eyes[0];
        const y = e.cy - e.ry * 0.2;
        const [l, r] = g.span(y);
        const top = g.crown(g.cx, g.rx * 0.35);
        const cupW = 5.5 * g.s;
        const cupH = 13 * g.s;
        const band = `M${f(l + 1)} ${f(y - cupH * 0.3)}C${f(l - 2)} ${f(top - 10 * g.s)} ${f(r + 2)} ${f(top - 10 * g.s)} ${f(r - 1)} ${f(y - cupH * 0.3)}`;
        const cup = (x: number, side: number) =>
            `<rect x="${f(x - cupW / 2)}" y="${f(y - cupH / 2)}" width="${f(cupW)}" height="${f(cupH)}" rx="${f(cupW / 2)}" fill="${LMDPC}"/>` +
            `<rect x="${f(x - cupW / 2 + (side > 0 ? cupW * 0.45 : 0))}" y="${f(y - cupH / 2 + 2)}" width="${f(cupW * 0.55)}" height="${f(cupH - 4)}" rx="${f(cupW * 0.27)}" fill="${LMDPC_LIGHT}"/>` +
            `<path d="M${f(x + side * cupW * 0.5)} ${f(y - cupH * 0.25)}V${f(y + cupH * 0.25)}" stroke="#fff" stroke-width="1.3" stroke-linecap="round" stroke-opacity=".9"/>`;
        const mic = `<path d="M${f(l + 1)} ${f(y + cupH * 0.3)}Q${f(l + 2)} ${f(y + cupH * 0.9)} ${f(l + 9 * g.s)} ${f(y + cupH * 0.85)}" fill="none" stroke="${LMDPC}" stroke-width="${f(1.8 * g.s)}" stroke-linecap="round"/><circle cx="${f(l + 9.5 * g.s)}" cy="${f(y + cupH * 0.85)}" r="${f(1.8 * g.s)}" fill="${LMDPC}"/>`;
        return {
            svg:
                `<path d="${band}" fill="none" stroke="${LMDPC}" stroke-width="${f(3.4 * g.s)}" stroke-linecap="round"/>` +
                `<path d="${band}" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="${f(1 * g.s)}" stroke-linecap="round" transform="translate(0 ${f(-0.8 * g.s)})"/>` +
                mic +
                cup(l, -1) +
                cup(r, 1),
            pts: [[l - cupW, y], [r + cupW, y], [g.cx, top - 9 * g.s], [l + 11 * g.s, y + cupH]],
        };
    },
    // YumeGo : bandeau blanc au soleil rouge, découpé à la tête, nœud qui dépasse à droite
    "hat-hachimaki-yumego": (g) => {
        const top = g.crown(g.cx, g.rx * 0.35);
        const eyeTop = Math.min(...g.eyes.map((e) => e.cy - e.ry));
        const h = 7.5 * g.s;
        const y = clamp(top + (eyeTop - top) * 0.45, top + 2, eyeTop - h - 1.5);
        const [, r] = g.span(y + h / 2);
        const knot = place(
            r - 1,
            y + h / 2,
            g.s,
            `<path d="M0-1L9-5.5L7.5 0.5Z" fill="#f2ede6"/><path d="M0 1L10 4.5L6 7.5Z" fill="${CREAM_DARK}"/><circle cx="0" cy="0" r="2.6" fill="#f2ede6"/>`,
            [[10, 5], [9, -6]],
        );
        return {
            inside:
                `<rect x="${f(g.cx - g.rx * 2)}" y="${f(y)}" width="${f(g.rx * 4)}" height="${f(h)}" fill="#fbf8f3"/>` +
                `<rect x="${f(g.cx - g.rx * 2)}" y="${f(y + h * 0.7)}" width="${f(g.rx * 4)}" height="${f(h * 0.3)}" fill="${CREAM_DARK}" fill-opacity=".6"/>` +
                `<circle cx="${f(g.mouthX)}" cy="${f(y + h / 2)}" r="${f(h * 0.42)}" fill="${YUMEGO}"/>`,
            svg: knot.svg,
            pts: knot.pts,
        };
    },
    "hat-pousse": (g) => {
        const { x, y } = crownPoint(g);
        return place(
            x,
            y,
            g.s,
            `<path d="M0 2Q-1-5 0-10" fill="none" stroke="${GREEN_DARK}" stroke-width="2.2" stroke-linecap="round"/>` +
                `<path d="M0-9C-3-15-10-15-12-11C-8-8-3-7.5 0-9Z" fill="${GREEN}"/>` +
                `<path d="M0-10C3-17 11-17 13-13C9-9.5 3-9 0-10Z" fill="${GREEN_DARK}"/>` +
                shine("M-9-11.2Q-5-12.6-1.6-10", 1.3, 0.5),
            [[-12, -11], [13, -14], [0, -16]],
        );
    },
    "hat-antenne": (g) => {
        const { x, y } = crownPoint(g, g.rx * 0.1);
        return place(
            x,
            y,
            g.s,
            `<path d="M0 2Q4-6-1-15" fill="none" stroke="${g.line}" stroke-width="2" stroke-linecap="round"/>` +
                `<circle cx="-1" cy="-17" r="3.6" fill="${ORANGE}"/>` +
                `<circle cx="-2.2" cy="-18.2" r="1.1" fill="#fff" fill-opacity=".75"/>`,
            [[-1, -21], [4, -2]],
        );
    },
    // Nœud posé en biais sur le côté droit du sommet
    "hat-noeud": (g) => {
        const x = g.cx + g.rx * 0.42;
        const y = g.crown(x, 3) + 3;
        return place(
            x,
            y,
            g.s,
            `<g transform="rotate(-18)">` +
                `<path d="M0 0C-3-7-11-7-11-1C-11 5-3 6 0 0Z" fill="${ORANGE}"/>` +
                `<path d="M0 0C3-7 11-7 11-1C11 5 3 6 0 0Z" fill="${ORANGE}"/>` +
                `<path d="M0 0C3 1 8 3 11-1C11 5 3 6 0 0Z" fill="${ORANGE_DARK}" fill-opacity=".5"/>` +
                `<circle cx="0" cy="0" r="2.8" fill="${ORANGE_DARK}"/>` +
                shine("M-8-2.5Q-6.5-5-3.5-4.5", 1.4, 0.55) +
                `</g>`,
            [[-12, -6], [12, -8], [0, 6]],
        );
    },
    "hat-noel": (g) => {
        const { x, y, k } = hatAnchor(g, 8, 54);
        return place(
            x,
            y,
            k,
            `<path d="M-25-3C-24-21-10-31 6-31C18-31 28-23 33-12L24-3Z" fill="${RED}"/>` +
                `<path d="M8-30.8C19-30 28-22 33-12L24-3H14C16-13 14-23 8-30.8Z" fill="${RED_DARK}" fill-opacity=".55"/>` +
                `<rect x="-28" y="-8" width="56" height="10" rx="5" fill="${CREAM}"/>` +
                [-20, -12, -4, 4, 12, 20].map((rx) => `<path d="M${rx} -5.5V-0.5" stroke="${CREAM_DARK}" stroke-width="2" stroke-linecap="round"/>`).join("") +
                `<circle cx="33" cy="-12" r="5.5" fill="${CREAM}"/><path d="M28.5-10A5.5 5.5 0 0 0 37.5-10Z" fill="${CREAM_DARK}"/>` +
                shine("M-17-13C-14-20-7-25 0-26"),
            [[-28, 2], [28, 2], [38, -12], [0, -32]],
        );
    },
    "hat-casquette": (g) => {
        const { x, y, k } = hatAnchor(g, 7, 54);
        return place(
            x,
            y,
            k,
            `<path d="M11-3H39C46-3 47 3 40 4H8Z" fill="${ORANGE_DARK}"/>` +
                `<path d="M-26 1C-26-22-14-30 0-30C14-30 26-22 26 1Z" fill="${ORANGE}"/>` +
                `<path d="M7-29.4C18-26 26-17 26 1H15C16-11 13-22 7-29.4Z" fill="${ORANGE_DARK}" fill-opacity=".45"/>` +
                `<path d="M-26 1H26" stroke="${ORANGE_DARK}" stroke-width="3" stroke-linecap="round"/>` +
                `<path d="M-12-18L-8-10L-4-16L0-10L4-18" fill="none" stroke="${CREAM}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` +
                `<circle cx="0" cy="-30" r="2.6" fill="${AMBER}"/>` +
                shine("M-19-13C-16-20-10-25-4-26.5"),
            [[-27, 2], [27, 2], [0, -33], [46, 2]],
        );
    },
    "hat-bonnet": (g) => {
        const { x, y, k } = hatAnchor(g, 8, 54);
        return place(
            x,
            y,
            k,
            `<path d="M-25-3C-25-29 25-29 25-3Z" fill="${SKY}"/>` +
                `<path d="M6-27.5C17-24 25-15 25-3H14C14-13 11-22 6-27.5Z" fill="${SKY_DARK}" fill-opacity=".55"/>` +
                [-15, -5, 5, 15]
                    .map((rx) => `<path d="M${rx} -6V${-6 - (22 - Math.abs(rx) * 0.75)}" stroke="${SKY_LIGHT}" stroke-width="2.2" stroke-linecap="round" stroke-opacity=".8"/>`)
                    .join("") +
                `<rect x="-28" y="-8" width="56" height="10" rx="5" fill="${CREAM}"/>` +
                [-20, -12, -4, 4, 12, 20].map((rx) => `<path d="M${rx} -5.5V-0.5" stroke="${CREAM_DARK}" stroke-width="2" stroke-linecap="round"/>`).join("") +
                `<circle cx="0" cy="-27" r="7" fill="${ORANGE}"/>` +
                `<path d="M-6-24A7 7 0 0 0 6-24" fill="${ORANGE_DARK}" fill-opacity=".5"/>` +
                `<circle cx="-2.4" cy="-29.4" r="2" fill="#fff" fill-opacity=".6"/>` +
                shine("M-17-13C-14-19-8-22-2-23"),
            [[-28, 2], [28, 2], [0, -34]],
        );
    },
    "hat-toque": (g) => {
        const { x, y, k } = hatAnchor(g, 7, 40);
        return place(
            x,
            y,
            k,
            `<path d="M-16-11V-1Q0 4 16-1V-11Z" fill="${INK_SOFT}"/>` +
                `<path d="M-33-14L0-26L33-14L0-2Z" fill="${INK}"/>` +
                `<path d="M-33-14L0-26L33-14Z" fill="${INK_SOFT}" fill-opacity=".7"/>` +
                `<circle cx="0" cy="-14" r="2.2" fill="${AMBER}"/>` +
                `<path d="M0-14Q15-14 22-9V3" fill="none" stroke="${AMBER}" stroke-width="2" stroke-linecap="round"/>` +
                `<path d="M19.5 2H24.5L25.5 9H18.5Z" fill="${AMBER}"/>` +
                shine("M-24-16L-3-23.5", 2, 0.35),
            [[-33, -14], [33, -14], [0, -26], [26, 9]],
        );
    },
    "hat-couronne": (g) => {
        const { x, y, k } = hatAnchor(g, 8, 46);
        return place(
            x,
            y,
            k,
            `<path d="M-21 0L-24-19L-12-9L0-24L12-9L24-19L21 0Z" fill="${AMBER}" stroke="${AMBER}" stroke-width="3" stroke-linejoin="round"/>` +
                `<path d="M-21.5-6H21.5L21 0H-21Z" fill="${AMBER_DARK}"/>` +
                `<circle cx="-24" cy="-19" r="3" fill="${AMBER_LIGHT}"/><circle cx="0" cy="-24" r="3.2" fill="${AMBER_LIGHT}"/><circle cx="24" cy="-19" r="3" fill="${AMBER_LIGHT}"/>` +
                `<circle cx="0" cy="-11" r="3.6" fill="${ORANGE}"/><circle cx="-11" cy="-6.5" r="2.3" fill="${SKY}"/><circle cx="11" cy="-6.5" r="2.3" fill="${VIOLET}"/>` +
                `<circle cx="-1.1" cy="-12.2" r="1.1" fill="#fff" fill-opacity=".8"/>` +
                shine("M-17.5-8.5L-19.5-15", 2.2),
            [[-25, 1], [25, 1], [0, -28]],
        );
    },
};

/** Coiffure : posée sur le sommet, à la largeur du haut de la tête. */
function hairAnchor(g: Geometry, sink: number, design: number) {
    const top = g.crown(g.cx, g.rx * 0.3);
    const [l, r] = g.span(top + 6 * g.s);
    return { x: (l + r) / 2, y: top + sink * g.s, k: clamp((r - l) / design, 0.55, 1.25) };
}

const HAIRS: Record<string, (g: Geometry) => Layer> = {
    // Frange balayée : elle épouse le haut de la tête (découpée à sa forme)
    // et s'arrête toujours au-dessus des yeux. Seule la petite boucle dépasse.
    "hair-meche": (g) => {
        const top = g.crown(g.cx, g.rx * 0.35);
        const eyeTop = Math.min(...g.eyes.map((e) => e.cy - e.ry));
        const d = clamp(Math.min(g.ry * 0.42, eyeTop - top - 3), 4, 30);
        const { cx, rx } = g;
        const L = cx - rx * 1.7;
        const R = cx + rx * 1.7;
        const y = (t: number) => f(top + d * t);
        const edge =
            `M${f(L)} ${f(top - 12)}H${f(R)}V${y(0.45)}` +
            `Q${f(cx + rx * 0.6)} ${y(0.95)} ${f(cx + rx * 0.28)} ${y(0.62)}` +
            `Q${f(cx + rx * 0.02)} ${y(1.05)} ${f(cx - rx * 0.3)} ${y(0.74)}` +
            `Q${f(cx - rx * 0.62)} ${y(1.12)} ${f(L)} ${y(1)}Z`;
        const curl = place(
            cx + rx * 0.12,
            top + 1.5,
            g.s,
            `<path d="M-3 2C-4-5 2-9 8-7.5C4-6.5 2.5-3.5 3 2Z" fill="${g.hair}"/>` + shine("M-1.5-2.5C-0.5-5.5 2-7 4.5-7.2", 1.6, 0.4),
            [[-4, 2], [8, -8]],
        );
        return {
            inside:
                `<path d="${edge}" fill="${g.hair}"/>` +
                `<path d="M${f(cx - rx * 0.05)} ${y(0.2)}Q${f(cx + rx * 0.35)} ${y(0.05)} ${f(cx + rx * 0.7)} ${y(0.2)}" fill="none" stroke="${g.hairShade}" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/>` +
                shine(`M${f(cx - rx * 0.6)} ${y(0.45)}Q${f(cx - rx * 0.35)} ${y(0.2)} ${f(cx - rx * 0.05)} ${y(0.22)}`, 2, 0.35),
            svg: curl.svg,
            pts: curl.pts,
        };
    },
    "hair-pics": (g) => {
        const { x, y, k } = hairAnchor(g, 5, 36);
        return place(
            x,
            y,
            k,
            `<path d="M-18 3L-15-10L-8-2L-2-17L4-3L11-13L13-1L18 3Z" fill="${g.hair}" stroke="${g.hair}" stroke-width="3" stroke-linejoin="round"/>` +
                `<path d="M4-3L11-13L13-1L18 3H6Z" fill="${g.hairShade}" fill-opacity=".55"/>` +
                shine("M-5-5L-2-12.5", 2, 0.4),
            [[-19, 3], [19, 3], [-2, -19]],
        );
    },
    "hair-chignon": (g) => {
        const { x, y, k } = hairAnchor(g, 3, 30);
        return place(
            x,
            y,
            k,
            `<circle cx="0" cy="-10" r="10" fill="${g.hair}"/>` +
                `<path d="M-9-6A10 10 0 0 0 9-6Z" fill="${g.hairShade}" fill-opacity=".55"/>` +
                `<path d="M-9-1Q0 2.5 9-1" fill="none" stroke="${ORANGE}" stroke-width="3.6" stroke-linecap="round"/>` +
                shine("M-6-14A7 7 0 0 1 -1-17", 2.2, 0.45),
            [[-11, 1], [11, 1], [0, -21]],
        );
    },
};

/** Verres centrés sur les yeux, branches jusqu'au bord réel de la tête. */
function lenses(g: Geometry, frame: string, width: number, draw: (x: number, y: number, rx: number, ry: number) => string): Layer {
    const [a, b] = [g.eyes[0], g.eyes[g.eyes.length - 1]];
    const gap = b.cx - a.cx;
    const rx = Math.max(5, Math.min(gap / 2 - 1.5, Math.max(a.rx, b.rx) + 5));
    const ry = Math.min(14, Math.max(Math.max(a.ry, b.ry) + 2.5, rx * 0.85));
    const y = (a.cy + b.cy) / 2;
    const [l, r] = g.span(y - ry * 0.3);
    const temple = (from: number, to: number) =>
        Math.abs(to - from) > 1.5
            ? `<path d="M${f(from)} ${f(y - ry * 0.3)}L${f(to)} ${f(y - ry * 0.45)}" stroke="${frame}" stroke-width="${width * 0.8}" stroke-linecap="round"/>`
            : "";
    const bridge = `<path d="M${f(a.cx + rx)} ${f(y)}Q${f((a.cx + b.cx) / 2)} ${f(y - 3)} ${f(b.cx - rx)} ${f(y)}" fill="none" stroke="${frame}" stroke-width="${width}" stroke-linecap="round"/>`;
    return {
        svg: temple(a.cx - rx, l + 1) + temple(b.cx + rx, r - 1) + draw(a.cx, y, rx, ry) + draw(b.cx, y, rx, ry) + bridge,
        pts: [[a.cx - rx, y], [b.cx + rx, y]],
    };
}

const GLASSES: Record<string, (g: Geometry) => Layer> = {
    // Monocle sur l'œil droit, chaînette qui retombe
    "glasses-monocle": (g) => {
        const e = g.eyes[g.eyes.length - 1];
        const r = clamp(Math.max(e.rx, e.ry) + 4, 6, 12);
        const cx = e.cx;
        const cy = e.cy;
        return {
            svg:
                `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="#fff" fill-opacity=".22" stroke="${AMBER}" stroke-width="2.2"/>` +
                `<path d="M${f(cx + r * 0.5)} ${f(cy + r * 0.87)}Q${f(cx + r * 0.9)} ${f(cy + r + 8)} ${f(cx + r + 4)} ${f(cy + r + 10)}" fill="none" stroke="${AMBER}" stroke-width="1.3" stroke-dasharray="1.6 1.8" stroke-linecap="round"/>` +
                shine(`M${f(cx - r * 0.55)} ${f(cy - r * 0.2)}Q${f(cx - r * 0.45)} ${f(cy - r * 0.6)} ${f(cx - r * 0.1)} ${f(cy - r * 0.65)}`, 1.5, 0.7),
            pts: [[cx + r + 4, cy + r + 10], [cx - r, cy - r]],
        };
    },
    "glasses-rondes": (g) =>
        lenses(
            g,
            g.line,
            2.2,
            (x, y, rx, ry) =>
                `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="#fff" fill-opacity=".22" stroke="${g.line}" stroke-width="2.2"/>` +
                shine(`M${f(x - rx * 0.55)} ${f(y - ry * 0.25)}Q${f(x - rx * 0.45)} ${f(y - ry * 0.6)} ${f(x - rx * 0.1)} ${f(y - ry * 0.65)}`, 1.6, 0.7),
        ),
    "glasses-carrees": (g) =>
        lenses(
            g,
            ORANGE,
            2.6,
            (x, y, rx, ry) =>
                `<rect x="${f(x - rx)}" y="${f(y - ry * 0.85)}" width="${f(rx * 2)}" height="${f(ry * 1.7)}" rx="3.5" fill="#fff" fill-opacity=".2" stroke="${ORANGE}" stroke-width="2.6"/>` +
                shine(`M${f(x - rx * 0.55)} ${f(y - ry * 0.35)}L${f(x - rx * 0.1)} ${f(y - ry * 0.55)}`, 1.6, 0.7),
        ),
    "glasses-soleil": (g) =>
        lenses(g, INK, 2.2, (x, y, rx, ry) => {
            const h = ry * 1.5;
            return (
                `<rect x="${f(x - rx)}" y="${f(y - h / 2)}" width="${f(rx * 2)}" height="${f(h)}" rx="${f(h * 0.45)}" fill="${INK}"/>` +
                `<rect x="${f(x - rx + 1.5)}" y="${f(y - h / 2 + 1.5)}" width="${f(rx * 2 - 3)}" height="${f(h * 0.4)}" rx="${f(h * 0.2)}" fill="${VIOLET}" fill-opacity=".45"/>` +
                shine(`M${f(x - rx * 0.5)} ${f(y - h * 0.12)}L${f(x - rx * 0.1)} ${f(y - h * 0.28)}`, 1.8, 0.75)
            );
        }),
};

/** Barbe & moustache : découpées à la forme de la tête, elles ne débordent jamais. */
/** Deux pommettes, sous chaque œil, côté extérieur. */
function cheeks(g: Geometry): Pt[] {
    const a = g.eyes[0];
    const b = g.eyes[g.eyes.length - 1];
    const y = Math.max(a.cy + a.ry, b.cy + b.ry) + 3.5 * g.s;
    const below: Pt[] = [
        [a.cx - 2 * g.s, y],
        [b.cx + 2 * g.s, y],
    ];
    if (below.every(([x, py]) => g.inside(x, py, 3.5 * g.s))) return below;
    // Yeux trop bas (gélule…) : à côté des yeux, côté extérieur
    return [
        [a.cx - a.rx - 5 * g.s, a.cy + a.ry * 0.3],
        [b.cx + b.rx + 5 * g.s, b.cy + b.ry * 0.3],
    ];
}

const FACES: Record<string, (g: Geometry) => Layer> = {
    "face-joues": (g) => ({
        clip: true,
        svg: cheeks(g)
            .map(([x, y]) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(5 * g.s)}" ry="${f(2.9 * g.s)}" fill="${PINK}" fill-opacity=".6"/>`)
            .join(""),
    }),
    "face-rousseur": (g) => {
        const tone = g.line === INK ? "#a85a32" : "#f2b48a";
        return {
            clip: true,
            svg: cheeks(g)
                .flatMap(([x, y]) =>
                    [[-2.6, -0.6], [0, 0.8], [2.6, -0.4], [-1, -2]].map(
                        ([dx, dy]) => `<circle cx="${f(x + dx * g.s)}" cy="${f(y + dy * g.s)}" r="${f(1.05 * g.s)}" fill="${tone}" fill-opacity=".8"/>`,
                    ),
                )
                .join(""),
        };
    },
    "face-pansement": (g) => {
        const [, [x, y]] = cheeks(g);
        return {
            clip: true,
            svg: place(
                x,
                y - 1,
                g.s,
                `<g transform="rotate(-28)">` +
                    `<rect x="-7" y="-2.6" width="14" height="5.2" rx="2.6" fill="#f6c98f"/>` +
                    `<rect x="-2.4" y="-2.6" width="4.8" height="5.2" fill="#e8b277"/>` +
                    `<circle cx="-4.6" cy="-0.9" r=".45" fill="#d39a5e"/><circle cx="-4.6" cy="0.9" r=".45" fill="#d39a5e"/><circle cx="4.6" cy="-0.9" r=".45" fill="#d39a5e"/><circle cx="4.6" cy="0.9" r=".45" fill="#d39a5e"/>` +
                    `</g>`,
            ).svg,
        };
    },
    // Moustache à la largeur de l'écart des yeux, toujours sous les yeux
    "face-moustache": (g) => {
        const a = g.eyes[0];
        const b = g.eyes[g.eyes.length - 1];
        const k = clamp((b.cx - a.cx + 10) / 36, 0.45, 1) * g.s;
        const y = Math.max(g.mouthY, g.eyeBottom + 4 * k);
        return {
            clip: true,
            svg: place(
                g.mouthX,
                y,
                k,
                `<path d="M0-0.5C-2.5-4.5-9-5.5-13.5-2.5C-16.5-0.5-18 2.5-16.5 4C-13.5 1.5-7.5 2.6 0 1.8C7.5 2.6 13.5 1.5 16.5 4C18 2.5 16.5-0.5 13.5-2.5C9-5.5 2.5-4.5 0-0.5Z" fill="${g.hair}"/>` +
                    `<path d="M0 1.8C7.5 2.6 13.5 1.5 16.5 4C17.6 2.9 17.2 1.4 16.4 0.6C13 1.4 7.5 1.2 0 0.6C-7.5 1.2-13 1.4-16.4 0.6C-17.2 1.4-17.6 2.9-16.5 4C-13.5 1.5-7.5 2.6 0 1.8Z" fill="${g.hairShade}" fill-opacity=".5"/>`,
            ).svg,
        };
    },
    "face-bouc": (g) => ({
        clip: true,
        svg: place(
            g.mouthX,
            g.mouthY + 4,
            g.s,
            `<path d="M-5.5 0Q0-2 5.5 0Q4.5 7 0 11.5Q-4.5 7-5.5 0Z" fill="${g.hair}"/>` + `<path d="M1.5 0Q4.5 0 5.5 0Q4.5 7 0 11.5Q2.5 6 1.5 0Z" fill="${g.hairShade}" fill-opacity=".5"/>`,
        ).svg,
    }),
    "face-barbe": (g) => {
        const top = g.eyeBottom + 3;
        const L = g.cx - g.rx * 1.6;
        const R = g.cx + g.rx * 1.6;
        const mw = 5 * g.s;
        return {
            clip: true,
            svg:
                `<path d="M${f(L)} ${f(top + 6)}Q${f(g.mouthX)} ${f(top - 3)} ${f(R)} ${f(top + 6)}V120H${f(L)}Z" fill="${g.hair}"/>` +
                `<path d="M${f(L)} ${f(g.mouthY + 12 * g.s)}Q${f(g.mouthX)} ${f(g.mouthY + 4 * g.s)} ${f(R)} ${f(g.mouthY + 12 * g.s)}V120H${f(L)}Z" fill="${g.hairShade}" fill-opacity=".45"/>` +
                `<ellipse cx="${f(g.mouthX)}" cy="${f(g.mouthY + 3 * g.s)}" rx="${f(mw)}" ry="${f(2.2 * g.s)}" fill="${g.head}"/>`,
        };
    },
};

/** Pommette gauche : à l'extérieur de l'œil, un peu plus bas, sans sortir de la tête. */
function cheek(g: Geometry): { x: number; y: number } {
    const e = g.eyes[0];
    let y = e.cy + e.ry * 0.9;
    // Yeux tout en bas de la tête : on remonte au niveau des yeux
    if (!g.inside(e.cx, y + 4 * g.s, 1)) y = e.cy;
    const [l] = g.span(y);
    return { x: Math.max(e.cx - e.rx - 5 * g.s, l + 5 * g.s), y };
}

const MARKS: Record<string, (g: Geometry) => Layer> = {
    "mark-coeur": (g) => {
        const { x, y } = cheek(g);
        return {
            clip: true,
            svg: place(x, y, g.s * 0.95, `<path d="M0 4.5C-5 1-5.5-3-3-4.3C-1.6-5 -0.4-4.4 0-3C0.4-4.4 1.6-5 3-4.3C5.5-3 5 1 0 4.5Z" fill="${PINK}"/>`).svg,
        };
    },
    "mark-grain": (g) => ({
        clip: true,
        svg: `<circle cx="${f(g.mouthX + 7 * g.s)}" cy="${f(Math.max(g.mouthY, g.eyeBottom + 3) + 1)}" r="${f(1.35 * g.s)}" fill="${g.line}" fill-opacity=".75"/>`,
    }),
    "mark-anneau": (g) => {
        const y = g.eyes[g.eyes.length - 1].cy + 4;
        const [, r] = g.span(y);
        return {
            svg:
                `<circle cx="${f(r - 1)}" cy="${f(y + 4)}" r="${f(3.6 * g.s)}" fill="none" stroke="${AMBER}" stroke-width="2.2"/>` +
                `<path d="M${f(r - 3.4 * g.s)} ${f(y + 2.4)}l1.2 -1" stroke="#fff" stroke-opacity=".8" stroke-width="1.2" stroke-linecap="round"/>`,
            pts: [[r + 4, y + 9]],
        };
    },
    "mark-sourcil": (g) => {
        const e = g.eyes[g.eyes.length - 1];
        const y = e.cy - e.ry - 3.5;
        return {
            clip: true,
            svg:
                `<circle cx="${f(e.cx - 1)}" cy="${f(y)}" r="2.1" fill="${AMBER}"/>` +
                `<circle cx="${f(e.cx + 3.6)}" cy="${f(y - 1.2)}" r="2.1" fill="${AMBER}"/>` +
                `<circle cx="${f(e.cx - 1.6)}" cy="${f(y - 0.6)}" r=".7" fill="#fff" fill-opacity=".8"/>`,
        };
    },
    "mark-etoile": (g) => {
        const { x, y } = cheek(g);
        return { clip: true, svg: place(x, y, g.s * 1.05, `<path d="M0-5.5Q0.7-0.7 5.5 0Q0.7 0.7 0 5.5Q-0.7 0.7-5.5 0Q-0.7-0.7 0-5.5Z" fill="${g.line}" fill-opacity=".85"/>`).svg };
    },
    "mark-eclair": (g) => {
        const { x, y } = cheek(g);
        return { clip: true, svg: place(x, y, g.s * 1.05, `<path d="M1.5-7L-4.5 1H-0.5L-2.5 7.5L4.5-1.5H0.5Z" fill="${ORANGE}" stroke="${ORANGE}" stroke-width="1" stroke-linejoin="round"/>`).svg };
    },
};

/**
 * Objets de l'univers Workyt : tenus en bas à droite, à cheval sur le bord
 * réel de la tête (quelle que soit sa forme).
 */
function holder(g: Geometry, inner: string): Layer {
    const y = g.cy + g.ry * 0.42;
    const [, r] = g.span(y);
    return place(r - 3 * g.s, y, g.s * 0.95, inner, [[-12, -13], [12, -13], [12, 12], [-12, 12]]);
}

const ITEMS: Record<string, (g: Geometry) => Layer> = {
    "item-mallette-stagey": (g) =>
        holder(
            g,
            `<path d="M-4-8V-10.5Q-4-12.5-2-12.5H2Q4-12.5 4-10.5V-8" fill="none" stroke="${STAGEY_DARK}" stroke-width="2.2"/>` +
                `<rect x="-11" y="-8" width="22" height="17" rx="3" fill="${STAGEY}"/>` +
                `<rect x="-11" y="1" width="22" height="8" rx="3" fill="${STAGEY_DARK}" fill-opacity=".55"/>` +
                `<path d="M-11-1.5H11" stroke="${STAGEY_DARK}" stroke-width="1.4"/>` +
                `<rect x="-2.6" y="-3.6" width="5.2" height="4.4" rx="1.2" fill="#fff"/>` +
                shine("M-8-5.5H-3", 1.4, 0.5),
        ),
    "item-laptop-learnhouse": (g) =>
        holder(
            g,
            `<rect x="-10" y="-11" width="20" height="14" rx="2" fill="${INK}"/>` +
                `<rect x="-8.2" y="-9.2" width="16.4" height="10.4" rx="1" fill="#fff"/>` +
                `<path d="M-3.4-2V-5.2L0-7.8L3.4-5.2V-2Z" fill="${INK}"/>` +
                `<rect x="-0.9" y="-4.4" width="1.8" height="2.4" fill="#fff"/>` +
                `<path d="M-13 3H13L11.5 6.5Q11 7.5 9.8 7.5H-9.8Q-11 7.5-11.5 6.5Z" fill="${INK_SOFT}"/>` +
                `<path d="M-3 3H3" stroke="#6b5d52" stroke-width="1.2" stroke-linecap="round"/>`,
        ),
    "item-carte-mde": (g) =>
        holder(
            g,
            `<g transform="rotate(-8)">` +
                `<rect x="-12" y="-8" width="24" height="16" rx="2.6" fill="${MDE}"/>` +
                `<rect x="-12" y="3" width="24" height="5" rx="2.4" fill="${MDE_DARK}" fill-opacity=".6"/>` +
                `<rect x="-9.5" y="-5.5" width="7.5" height="9" rx="1.4" fill="#fff"/>` +
                `<circle cx="-5.75" cy="-2.4" r="1.8" fill="${MDE}"/><path d="M-8.6 2.6Q-5.75-1.6-2.9 2.6Z" fill="${MDE}"/>` +
                `<path d="M0.5-3.5H9M0.5 0H6.5" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>` +
                `</g>`,
        ),
    "item-crayon": (g) =>
        holder(
            g,
            `<g transform="rotate(32)">` +
                `<rect x="-3.2" y="-10" width="6.4" height="16" fill="${ORANGE}"/>` +
                `<rect x="0.6" y="-10" width="2.6" height="16" fill="${ORANGE_DARK}" fill-opacity=".5"/>` +
                `<rect x="-3.2" y="-12.6" width="6.4" height="2.8" fill="#cfc6ba"/>` +
                `<rect x="-3.2" y="-16" width="6.4" height="3.6" rx="1.6" fill="#ff9fb0"/>` +
                `<path d="M-3.2 6L0 12.5L3.2 6Z" fill="${CREAM_DARK}"/>` +
                `<path d="M-1.2 10.1L0 12.5L1.2 10.1Z" fill="${INK}"/>` +
                `</g>`,
        ),
    "item-livre": (g) =>
        holder(
            g,
            `<g transform="rotate(10)">` +
                `<rect x="-9" y="-11" width="17" height="21" rx="2.2" fill="${ORANGE}"/>` +
                `<rect x="4.5" y="-9.6" width="4.6" height="18.2" rx="1" fill="${CREAM}"/>` +
                `<rect x="-9" y="-11" width="3.6" height="21" rx="1.6" fill="${ORANGE_DARK}"/>` +
                `<rect x="-3.2" y="-6.4" width="6.4" height="3" rx="1.2" fill="${CREAM}"/>` +
                shine("M-2.5 6.5L2.5 6.5", 1.4, 0.45) +
                `</g>`,
        ),
    "item-bulle": (g) =>
        holder(
            g,
            `<path d="M-10-10H9Q12-10 12-7V4Q12 7 9 7H-1L-6 11.5L-5.5 7H-10Q-13 7-13 4V-7Q-13-10-10-10Z" fill="${SKY}"/>` +
                `<path d="M-13 1V4Q-13 7-10 7H-5.5L-6 11.5L-1 7H9Q12 7 12 4V1Z" fill="${SKY_DARK}" fill-opacity=".45"/>` +
                `<path d="M-3-3.2C-3-6.6 3-6.6 3-3.4C3-1.4 0.4-1 0.2 1" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>` +
                `<circle cx="0.2" cy="4" r="1.3" fill="#fff"/>`,
        ),
    // Version miniature de public/badge/champignon.svg
    "item-champignon": (g) =>
        holder(
            g,
            `<g transform="rotate(-12)">` +
                `<path d="M-3.6 1H3.6L4.2 7.6Q4.2 10 1.8 10H-1.8Q-4.2 10-4.2 7.6Z" fill="#fbeed6"/>` +
                `<path d="M-11 2C-11-6-5.5-11 0-11C5.5-11 11-6 11 2C11 3 10 3.5 9 3.5H-9C-10 3.5-11 3-11 2Z" fill="${VIOLET}"/>` +
                `<path d="M-10.3-2.8C-9-8-4.6-11 0-11C4.6-11 9-8 10.3-2.8Z" fill="${ORANGE}"/>` +
                `<circle cx="-4.6" cy="-5.6" r="2.2" fill="${CREAM}"/><circle cx="3.4" cy="-7.4" r="1.8" fill="${CREAM}"/><circle cx="6.4" cy="-1" r="1.6" fill="${CREAM}"/><circle cx="-1" cy="0.6" r="1.3" fill="${CREAM}"/>` +
                shine("M-6.5-8.6C-4.6-10-2.4-10.6 0-10.6", 1.4, 0.55) +
                `</g>`,
        ),
    // Version miniature de public/badge/braise.svg : roche sombre, fissures incandescentes
    "item-braise": (g) =>
        holder(
            g,
            `<path d="M-8-4L-3-9.5L5-9.5L10.5-3.5L9.5 5L3 10.5L-6 9.5L-10.5 3Z" fill="#2b211c"/>` +
                `<path d="M-8-4L-3-9.5L5-9.5L10.5-3.5L2-1L-4-1.5Z" fill="#574538"/>` +
                `<path d="M2-1L10.5-3.5L9.5 5L3 10.5Z" fill="#1f1814"/>` +
                `<path d="M-1.5-1L0.5 3L-1.5 6L0.5 9.5M0.5 3L5 4.5M-1.5 6L-6 5" fill="none" stroke="${ORANGE}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" stroke-opacity=".55"/>` +
                `<path d="M-1.5-1L0.5 3L-1.5 6L0.5 9.5M0.5 3L5 4.5M-1.5 6L-6 5" fill="none" stroke="${AMBER_LIGHT}" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>` +
                shine("M-6.5-4.5L-2.6-8.4", 1.4, 0.35),
        ),
};

/* ─────────────── Tenues Foxy ───────────────
 * Une tenue transforme l'avatar en Foxy : la houppette en cœur, les joues
 * blanches duveteuses qui dépassent, de larges oreilles qui sortent de la tête
 * (posées sur son vrai contour : pente d'un triangle, bosses d'un soleil…), et
 * un reflet dans les yeux. Motif découpé à la forme de la tête, yeux redessinés
 * par-dessus. Certaines sont animées (CSS dans le SVG, coupé si l'utilisateur
 * réduit les animations).
 */

type EarColors = { outer: string; inner: string; tip?: string; fur?: string };

type SkinDef = {
    /** Fond et motif, dessinés dans la tête (découpés à sa forme). */
    paint: (g: Geometry) => string;
    /** Masque clair façon Foxy (joues + menton) et touffes des joues. */
    mask?: string;
    ears: EarColors | ((side: -1 | 1) => EarColors);
    eyes: string;
    /** Attributs en plus sur les yeux (contour, classe d'animation…). */
    eyeAttrs?: string;
    /** Reflet blanc dans les yeux (yeux foncés). */
    sparkle?: boolean;
    nose?: string;
    /** Dessiné dans la tête, au-dessus du masque (bouche de citrouille…). */
    detail?: (g: Geometry) => string;
    /** Sur le sommet, au-dessus des oreilles : houppette, tige, antenne… */
    top?: (g: Geometry) => Layer;
    css?: string;
};

const REDUCED = `@media (prefers-reduced-motion: reduce){.wk-a{animation:none!important}}`;

/**
 * Oreille gauche autour de sa base (0,0) : base large enfoncée dans la tête
 * (même couleur, pas de couture), pointe un peu recourbée, touffe de poils.
 */
function ear(c: EarColors, side: -1 | 1): string {
    const mirror = side === 1 ? ` transform="scale(-1 1)"` : "";
    const fur = c.fur ?? c.inner;
    return (
        `<g${mirror}><g transform="rotate(-16)">` +
        `<path d="M-12 8C-13.5-5-10.5-16-5.5-25C0-19.5 7-11 12 8Z" fill="${c.outer}"/>` +
        `<path d="M-7 5C-8-4-6.5-11.5-4.5-17.5C-1-13 3.5-6.5 6.5 5Z" fill="${c.inner}"/>` +
        `<path d="M-7 5L-5.5 0.5L-3.6 4L-1.6-1.4L0.6 3.6L2.6-0.4L4.2 4.6Z" fill="${fur}"/>` +
        (c.tip ? `<path d="M-8.9-16.8C-7.9-19.6-6.8-22.4-5.5-25C-3.4-22.9-1.5-20.6 0.3-18.3C-2.9-17.2-5.9-16.7-8.9-16.8Z" fill="${c.tip}"/>` : "") +
        `</g></g>`
    );
}

function earLayer(g: Geometry, colors: SkinDef["ears"]): Layer {
    const k = clamp(g.rx * 0.55, 9.5, 21) / 20;
    let svg = "";
    const pts: Pt[] = [];
    // Sur une tête pointue (triangle, goutte), le contour descend vite : on
    // rapproche les oreilles du sommet pour qu'elles ne flottent pas sur les pentes.
    const top = g.crown(g.cx, g.rx * 0.2);
    let dx = g.rx * 0.56;
    while (dx > g.rx * 0.22 && (g.crown(g.cx - dx, 1.5) - top > g.ry * 0.4 || g.crown(g.cx + dx, 1.5) - top > g.ry * 0.4)) dx -= 1;
    for (const side of [-1, 1] as const) {
        const x = g.cx + side * dx;
        // Base enfoncée sous le contour : l'oreille sort de la tête
        const y = g.crown(x, 1.5) + 7 * k;
        const c = typeof colors === "function" ? colors(side) : colors;
        const p = place(x, y, k, ear(c, side), [[side * -12, 8], [side * 12, -26], [side * 4, -27]]);
        svg += p.svg;
        pts.push(...(p.pts ?? []));
    }
    return { svg, pts };
}

/** Masque clair de Foxy : deux joues rondes et le menton, sous les yeux. */
function foxMask(g: Geometry, c: string): string {
    const y = g.eyeBottom + g.ry * 0.28;
    const a = g.eyes[0];
    const b = g.eyes[g.eyes.length - 1];
    return (
        `<g fill="${c}">` +
        `<ellipse cx="${f(a.cx - a.rx * 0.6)}" cy="${f(y)}" rx="${f(g.rx * 0.52)}" ry="${f(g.ry * 0.36)}"/>` +
        `<ellipse cx="${f(b.cx + b.rx * 0.6)}" cy="${f(y)}" rx="${f(g.rx * 0.52)}" ry="${f(g.ry * 0.36)}"/>` +
        `<ellipse cx="${f(g.mouthX)}" cy="${f(y + g.ry * 0.42)}" rx="${f(g.rx * 0.6)}" ry="${f(g.ry * 0.45)}"/>` +
        `</g>`
    );
}

/** Touffes des joues qui dépassent du contour, comme le pelage de Foxy. */
function cheekTufts(g: Geometry, c: string): Layer {
    const y = g.eyeBottom + g.ry * 0.3;
    const [l, r] = g.span(y);
    const k = g.s;
    // Base de la tête trop proche (triangle, gélule) : les touffes pendraient dessous
    if (!g.inside(g.cx, y + 8 * k, 0)) return { svg: "", pts: [] };
    const tuft = (x: number, side: -1 | 1) =>
        `<path transform="translate(${f(x)} ${f(y)}) scale(${f(side * k)} ${f(k)})" d="M-1-6L5.5-3.2L1.5-1.2L6.5 2L1.6 2.8L4.2 6.5L-1 4.6Z" fill="${c}"/>`;
    return {
        svg: tuft(l + 1, -1) + tuft(r - 1, 1),
        pts: [[l - 6 * k, y], [r + 6 * k, y]],
    };
}

/** Houppette en cœur de Foxy, plantée au sommet. */
function crest(g: Geometry, c: string, shade: string): Layer {
    const top = g.crown(g.cx, g.rx * 0.25);
    return place(
        g.cx + g.rx * 0.04,
        top + 4 * g.s,
        g.s * 1.05,
        `<path d="M0 3C-8 0.5-10.5-9.5-4-14C0-16.5 4-13 2.5-9C6.5-14.5 13-11.5 10.5-5C9-1 4.5 2 0 3Z" fill="${c}"/>` +
            `<path d="M-2-1C-5.5-4.5-5-9.5-1.6-11.2M3.6-2C6.5-4 7.6-7.4 6.4-9.4" fill="none" stroke="${shade}" stroke-width="1.6" stroke-linecap="round"/>` +
            shine("M-5.5-9.5C-4.6-12-2.8-13.4-1-13.6", 1.4, 0.5),
        [[-11, -15], [12, -14], [0, 3]],
    );
}

/** Petit museau sous les yeux. */
const nose = (g: Geometry, color: string) =>
    place(g.mouthX, g.eyeBottom + 3.2 * g.s, g.s, `<path d="M-3.2-1.2Q0-2.8 3.2-1.2Q1.4 2.4 0 2.6Q-1.4 2.4-3.2-1.2Z" fill="${color}"/><circle cx="-1.2" cy="-1.2" r=".7" fill="#fff" fill-opacity=".7"/>`).svg;

const fill = (c: string) => `<rect x="-20" y="-20" width="140" height="140" fill="${c}"/>`;

/** Ombre douce en bas et reflet en haut à gauche, comme sur nos badges. */
const shade = (g: Geometry, c: string) =>
    `<ellipse cx="${f(g.cx + g.rx * 0.2)}" cy="${f(g.cy + g.ry * 1.15)}" rx="${f(g.rx * 1.3)}" ry="${f(g.ry * 0.55)}" fill="${c}" fill-opacity=".35"/>`;
const gloss = (g: Geometry) =>
    `<ellipse cx="${f(g.cx - g.rx * 0.45)}" cy="${f(g.cy - g.ry * 0.55)}" rx="${f(g.rx * 0.32)}" ry="${f(g.ry * 0.17)}" fill="#fff" fill-opacity=".22" transform="rotate(-25 ${f(g.cx - g.rx * 0.45)} ${f(g.cy - g.ry * 0.55)})"/>`;

/** Points semés sur la tête, en évitant les yeux. */
function scatter(g: Geometry, spots: Pt[], draw: (x: number, y: number) => string): string {
    return spots
        .map(([u, v]) => [g.cx + u * g.rx, g.cy + v * g.ry] as Pt)
        .filter(([x, y]) => g.eyes.every((e) => Math.hypot(x - e.cx, y - e.cy) > Math.max(e.rx, e.ry) + 4))
        .map(([x, y]) => draw(x, y))
        .join("");
}

const FOX_ORANGE = "#ff6a1a";
const FOX_WHITE = "#fff8ee";

/** Petite étincelle à 4 branches autour de (0,0). */
const star4 = (c: string, cls = "") => `<path${cls ? ` class="${cls}"` : ""} d="M0-3Q.5-.5 3 0Q.5 .5 0 3Q-.5 .5-3 0Q-.5-.5 0-3Z" fill="${c}"/>`;
/** Étoile à 5 branches de rayon r autour de (0,0). */
const star5 = (r: number, c: string) => {
    const pts = Array.from({ length: 10 }, (_, i) => {
        const a = (Math.PI / 5) * i - Math.PI / 2;
        const k = i % 2 ? r * 0.45 : r;
        return `${f(Math.cos(a) * k)} ${f(Math.sin(a) * k)}`;
    });
    return `<path d="M${pts.join("L")}Z" fill="${c}" stroke="#a8740f" stroke-width=".4" stroke-linejoin="round"/>`;
};
/** Feuille d'érable d'environ 12 unités autour de (0,0). */
const mapleLeaf = (c: string) =>
    `<path d="M0-6L1.4-3.2L3.6-4L3-1.2L5.6-1.6L4.6 .6L6 1.6L2 3L2.4 4.6L.6 4.2L.6 6.4L-.6 6.4L-.6 4.2L-2.4 4.6L-2 3L-6 1.6L-4.6 .6L-5.6-1.6L-3-1.2L-3.6-4L-1.4-3.2Z" fill="${c}"/>`;
/** Scintillement des étincelles (transform-box pour grossir sur place). */
const TWINKLE = `.wk-twinkle{transform-box:fill-box;transform-origin:center;animation:wk-twinkle 2.2s ease-in-out infinite}@keyframes wk-twinkle{0%,100%{opacity:0;scale:.4}50%{opacity:1;scale:1}}`;

const SKINS: Record<string, SkinDef> = {
    "skin-foxy": {
        paint: (g) => fill(FOX_ORANGE) + shade(g, ORANGE_DARK) + gloss(g),
        mask: FOX_WHITE,
        ears: { outer: FOX_ORANGE, inner: "#ffd2b0", tip: INK_SOFT, fur: FOX_WHITE },
        eyes: INK,
        sparkle: true,
        nose: INK,
        top: (g) => crest(g, "#ff4d2e", "#c8341a"),
    },
    // Foxy Frenchies : renard rouge, masque blanc, intérieur des oreilles et col bleus
    "skin-tricolore": {
        paint: (g) =>
            fill("#e8412f") +
            shade(g, "#b92a23") +
            gloss(g) +
            `<rect x="-20" y="${f(g.cy + g.ry * 0.62)}" width="140" height="60" fill="#2f55d4"/>`,
        mask: "#fbf8f3",
        ears: { outer: "#e8412f", inner: "#2f55d4", tip: "#2f55d4", fur: "#fbf8f3" },
        eyes: INK,
        sparkle: true,
        nose: INK,
        top: (g) => crest(g, "#e8412f", "#b92a23"),
    },
    // Foxy Sably : sable chaud, dunes qui défilent, grains qui volent
    "skin-sable": {
        paint: (g) => {
            const x0 = g.cx - g.rx * 2;
            const wave = (y: number) => {
                let d = `M${f(x0)} ${f(y)}`;
                for (let x = x0; x < x0 + g.rx * 4 + 40; x += 20) d += `q5 -3 10 0t10 0`;
                return d;
            };
            const grains = [
                [-0.6, -0.5, 0], [0.2, -0.7, 1.2], [0.7, -0.2, 2.1], [-0.3, 0.4, 0.6], [0.5, 0.55, 1.7], [-0.75, 0.15, 2.6],
            ]
                .map(
                    ([u, v, d]) =>
                        `<circle class="wk-a wk-grain" style="animation-delay:-${d}s" cx="${f(g.cx + u * g.rx)}" cy="${f(g.cy + v * g.ry)}" r="${f(0.9 * g.s)}" fill="#fff3c4"/>`,
                )
                .join("");
            return (
                fill("#e2ad55") +
                shade(g, "#b97d33") +
                [0.15, 0.9]
                    .map(
                        (t, i) =>
                            `<path class="wk-a wk-dune" style="animation-duration:${5 + i * 1.5}s" d="${wave(g.cy - g.ry + t * g.ry * 2)}" fill="none" stroke="#f7d993" stroke-width="1.5" stroke-linecap="round" stroke-opacity=".7"/>`,
                    )
                    .join("") +
                grains +
                gloss(g)
            );
        },
        mask: "#f7e2b3",
        ears: { outer: "#e2ad55", inner: "#f7d993", tip: "#8c5a24", fur: "#fbecc8" },
        eyes: INK,
        sparkle: true,
        nose: "#5b3a1c",
        top: (g) => crest(g, "#e2ad55", "#a8712c"),
        css:
            `.wk-dune{animation:wk-dune 6s linear infinite}@keyframes wk-dune{to{transform:translateX(-20px)}}` +
            `.wk-grain{animation:wk-grain 3.2s ease-in-out infinite}@keyframes wk-grain{0%{transform:translate(0,0);opacity:0}30%{opacity:1}100%{transform:translate(9px,-5px);opacity:0}}`,
    },
    // Foxy WaterMelon : chair rouge, pépins, écorce, feuille sur la tête
    "skin-pasteque": {
        paint: (g) => {
            const rind = g.cy + g.ry * 0.62;
            return (
                fill("#f0525a") +
                scatter(
                    g,
                    [[-0.55, -0.5], [0.05, -0.62], [0.6, -0.4], [-0.75, 0.05], [0.78, 0.1], [-0.35, 0.35], [0.35, 0.38]],
                    (x, y) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(1.1 * g.s)}" ry="${f(1.8 * g.s)}" fill="${INK}" fill-opacity=".8"/>`,
                ) +
                `<rect x="-20" y="${f(rind)}" width="140" height="3" fill="#fbf3e4"/>` +
                `<rect x="-20" y="${f(rind + 3)}" width="140" height="4" fill="#9fd36b"/>` +
                `<rect x="-20" y="${f(rind + 7)}" width="140" height="60" fill="#3f9a4a"/>` +
                gloss(g)
            );
        },
        ears: { outer: "#3f9a4a", inner: "#9fd36b", fur: "#c9ec9c" },
        eyes: INK,
        sparkle: true,
        nose: INK,
        top: (g) => {
            const top = g.crown(g.cx, g.rx * 0.25);
            return place(
                g.cx,
                top + 3 * g.s,
                g.s,
                `<path d="M0 2Q-0.5-4 1.5-8" fill="none" stroke="#2f7a38" stroke-width="2.2" stroke-linecap="round"/>` +
                    `<path d="M1.5-7C5-12 12-11 13-6C9-4 4-4 1.5-7Z" fill="#5db863"/>` +
                    `<path d="M3-7C6-8 9-8 11-6.5" fill="none" stroke="#3f9a4a" stroke-width="1" stroke-linecap="round"/>`,
                [[13, -11], [0, 2]],
            );
        },
    },
    // Foxy Mecha : plaques d'acier, rivets, visière cyan qui pulse, antenne
    "skin-mecha": {
        paint: (g) => {
            const a = g.eyes[0];
            const b = g.eyes[g.eyes.length - 1];
            const h = Math.max(a.ry, b.ry) * 2 + 6;
            const y = (a.cy + b.cy) / 2;
            return (
                fill("#93a6ba") +
                `<rect x="-20" y="-20" width="140" height="${f(g.cy - g.ry * 0.35 + 20)}" fill="#b4c3d2"/>` +
                `<path d="M${f(g.cx)} -20V${f(y - h / 2)}M${f(g.cx)} ${f(y + h / 2)}V120" stroke="#6c8094" stroke-width="1.2"/>` +
                `<path d="M-20 ${f(g.cy + g.ry * 0.45)}H120" stroke="#6c8094" stroke-width="1.2"/>` +
                scatter(g, [[-0.7, -0.6], [0.7, -0.6], [-0.7, 0.75], [0.7, 0.75]], (x, yy) => `<circle cx="${f(x)}" cy="${f(yy)}" r="${f(1.1 * g.s)}" fill="#6c8094"/>`) +
                `<rect x="${f(a.cx - a.rx - 6)}" y="${f(y - h / 2)}" width="${f(b.cx - a.cx + a.rx + b.rx + 12)}" height="${f(h)}" rx="${f(h / 2)}" fill="#12324a"/>` +
                gloss(g)
            );
        },
        ears: { outer: "#93a6ba", inner: "#12324a", tip: "#6c8094", fur: "#5fe6f5" },
        eyes: "#6ff3ff",
        eyeAttrs: `class="wk-a wk-pulse"`,
        top: (g) => {
            const top = g.crown(g.cx, g.rx * 0.2);
            return place(
                g.cx,
                top + 2,
                g.s,
                `<path d="M0 2V-9" stroke="#6c8094" stroke-width="2" stroke-linecap="round"/>` +
                    `<circle class="wk-a wk-pulse" cx="0" cy="-11" r="2.8" fill="#6ff3ff"/>`,
                [[0, -14]],
            );
        },
        css: `.wk-pulse{animation:wk-pulse 2.4s ease-in-out infinite}@keyframes wk-pulse{50%{opacity:.5}}`,
    },
    // Foxy Hallo / Terreur : vraie citrouille d'Halloween, sculptée et éclairée
    "skin-citrouille": {
        paint: (g) =>
            fill("#f5891f") +
            // Côtes : bandes alternées sombres/claires
            [-0.62, 0, 0.62]
                .map(
                    (u) =>
                        `<ellipse cx="${f(g.cx + u * g.rx)}" cy="${f(g.cy)}" rx="${f(g.rx * 0.3)}" ry="${f(g.ry * 1.2)}" fill="#ffa443" fill-opacity=".55"/>`,
                )
                .join("") +
            [-0.31, 0.31]
                .map(
                    (u) =>
                        `<path d="M${f(g.cx + u * g.rx)} ${f(g.cy - g.ry * 1.2)}Q${f(g.cx + u * g.rx * 1.35)} ${f(g.cy)} ${f(g.cx + u * g.rx)} ${f(g.cy + g.ry * 1.2)}" fill="none" stroke="#c9600b" stroke-width="1.6"/>`,
                )
                .join("") +
            shade(g, "#b4520a"),
        ears: { outer: "#e2761a", inner: "#ffcf66", tip: "#6b3a12", fur: "#ffe08a" },
        // Yeux sculptés : flamme jaune qui vacille
        eyes: "#ffd23f",
        eyeAttrs: `class="wk-a wk-flame" stroke="#5a2a05" stroke-width="1.4" paint-order="stroke"`,
        detail: (g) => {
            const y = Math.max(g.mouthY, g.eyeBottom + 4 * g.s) + 1.5 * g.s;
            const w = clamp(g.eyes[g.eyes.length - 1].cx - g.eyes[0].cx + 6, 10, 26);
            const x = g.mouthX;
            const z = (dy: number) =>
                `M${f(x - w / 2)} ${f(y + dy)}L${f(x - w / 4)} ${f(y + 3 * g.s + dy)}L${f(x)} ${f(y + dy)}L${f(x + w / 4)} ${f(y + 3 * g.s + dy)}L${f(x + w / 2)} ${f(y + dy)}`;
            return (
                `<path d="${z(0)}Q${f(x)} ${f(y + 9 * g.s)} ${f(x - w / 2)} ${f(y)}Z" fill="#5a2a05"/>` +
                `<path class="wk-a wk-flame" d="${z(1.2)}Q${f(x)} ${f(y + 7.6 * g.s)} ${f(x - w / 2)} ${f(y + 1.2)}Z" fill="#ffd23f"/>`
            );
        },
        top: (g) => {
            const top = g.crown(g.cx, g.rx * 0.25);
            return place(
                g.cx,
                top + 3 * g.s,
                g.s,
                `<path d="M-2.5 2L-2-6Q0-9 3-8L2.5 2Z" fill="#5b7a2a"/>` +
                    `<path d="M2-6C6-7 7-3 10-4C12-4.6 12.5-7 11-8" fill="none" stroke="#5b7a2a" stroke-width="1.4" stroke-linecap="round"/>` +
                    `<path d="M-2-3C-7-7-12-4-12 0C-8 0-4-0.5-2-3Z" fill="#6fa23a"/>`,
                [[-12, 0], [12, -8], [0, -9]],
            );
        },
        css: `.wk-flame{animation:wk-flame 1.8s ease-in-out infinite}@keyframes wk-flame{0%,100%{opacity:1}40%{opacity:.75}60%{opacity:.9}}`,
    },

    // ── Partenaires ──
    // YumeGo : renard rose pâle, fleur de cerisier sur la tête, pétales qui tombent
    "skin-sakura": {
        paint: (g) => {
            const petal = (u: number, delay: number, dur: number) =>
                `<g transform="translate(${f(g.cx + u * g.rx)} ${f(g.cy - g.ry - 4)})"><path class="wk-a wk-petal" style="animation-delay:-${delay}s;animation-duration:${dur}s" d="M0-2.4Q2.2-1.4 0 2.4Q-2.2-1.4 0-2.4Z" fill="#f08fb2"/></g>`;
            return fill("#f9cfdc") + shade(g, "#e9a3bb") + gloss(g) + petal(-0.6, 0, 6) + petal(-0.1, 2.2, 7) + petal(0.45, 4.1, 6.5) + petal(0.8, 1.1, 7.5);
        },
        mask: "#fff6f8",
        ears: { outer: "#f9cfdc", inner: "#fff6f8", tip: YUMEGO, fur: "#ffffff" },
        eyes: INK,
        sparkle: true,
        nose: YUMEGO,
        top: (g) => {
            const top = g.crown(g.cx, g.rx * 0.25);
            const flower = [0, 72, 144, 216, 288]
                .map((a) => `<ellipse cx="0" cy="-4" rx="2.6" ry="4" fill="#fbe3ea" transform="rotate(${a})"/>`)
                .join("");
            return place(g.cx + g.rx * 0.15, top + 3 * g.s, g.s, flower + `<circle r="2" fill="${YUMEGO}"/>`, [[-7, -7], [7, 7]]);
        },
        css: `.wk-petal{animation:wk-petal 6s linear infinite}@keyframes wk-petal{0%{translate:0 0;rotate:0deg;opacity:0}10%{opacity:1}100%{translate:-10px 80px;rotate:220deg;opacity:.2}}`,
    },
    // Le Monde du PC : renard graphite, néons RGB qui changent de couleur
    "skin-gamer": {
        paint: (g) =>
            fill(LMDPC) +
            `<ellipse cx="${f(g.cx - g.rx * 0.45)}" cy="${f(g.cy - g.ry * 0.55)}" rx="${f(g.rx * 0.32)}" ry="${f(g.ry * 0.17)}" fill="#fff" fill-opacity=".08"/>`,
        // Néons RGB au-dessus du masque, calés sur le vrai bas de la tête
        // (un triangle s'arrête bien plus haut qu'un rond)
        detail: (g) => {
            let bottom = -Infinity;
            for (const [px, py] of g.pts) if (Math.abs(px - g.cx) <= g.rx * 0.5 && py > bottom) bottom = py;
            const low = Math.min(g.cy + g.ry * 0.85, bottom - 2.5 * g.s);
            return [low - 3.5 * g.s, low]
                .map(
                    (y, i) =>
                        `<path class="wk-a wk-rgb" style="animation-delay:-${i * 0.6}s" d="M-20 ${f(y)}H120" stroke="#ff3d6e" stroke-width="${f(1.4 * g.s)}"/>`,
                )
                .join("");
        },
        mask: "#3b404c",
        ears: { outer: LMDPC, inner: LMDPC_LIGHT, tip: "#ff3d6e", fur: "#5a6070" },
        eyes: "#ffffff",
        nose: "#ffffff",
        top: (g) => crest(g, LMDPC_LIGHT, "#ff3d6e"),
        css: `.wk-rgb{animation:wk-rgb 4s linear infinite}@keyframes wk-rgb{0%,100%{stroke:#ff3d6e}33%{stroke:#3dd6ff}66%{stroke:#7dff6a}}`,
    },
    // Stagey : Foxy en costume, chemise et cravate bleue
    "skin-costume": {
        paint: (g) => fill(FOX_ORANGE) + gloss(g),
        mask: FOX_WHITE,
        ears: { outer: FOX_ORANGE, inner: "#ffd2b0", tip: INK_SOFT, fur: FOX_WHITE },
        eyes: INK,
        sparkle: true,
        nose: INK,
        detail: (g) => {
            const y = g.cy + g.ry * 0.62;
            const x = g.mouthX;
            return (
                `<rect x="-20" y="${f(y)}" width="140" height="60" fill="#1f3b73"/>` +
                `<path d="M${f(x - 7 * g.s)} ${f(y)}L${f(x)} ${f(y + 8 * g.s)}L${f(x + 7 * g.s)} ${f(y)}Z" fill="#fbf8f3"/>` +
                `<path d="M${f(x - 2 * g.s)} ${f(y + 1)}H${f(x + 2 * g.s)}L${f(x + 1.4 * g.s)} ${f(y + 3 * g.s)}L${f(x + 2.4 * g.s)} ${f(y + 10 * g.s)}L${f(x)} ${f(y + 12 * g.s)}L${f(x - 2.4 * g.s)} ${f(y + 10 * g.s)}L${f(x - 1.4 * g.s)} ${f(y + 3 * g.s)}Z" fill="${STAGEY}"/>`
            );
        },
        top: (g) => crest(g, "#ff4d2e", "#c8341a"),
    },

    // Foxy Pink : renarde rose bonbon, frange en mèches, houppette rose
    "skin-pink": {
        paint: (g) => fill("#f45d93") + shade(g, "#d13d77") + fringe(g, "#ff80ae", "#d13d77") + gloss(g),
        mask: "#ffd3e2",
        ears: { outer: "#f45d93", inner: "#ffa6c6", tip: "#b52a62", fur: "#ffd3e2" },
        eyes: INK,
        sparkle: true,
        nose: "#8a1f4a",
        top: (g) => crest(g, "#ff80ae", "#d13d77"),
    },
    // Foxy WaMe : visage vert tendre, frange rose, une oreille rose et une noire
    "skin-wame": {
        paint: (g) => fill("#cfe6a6") + shade(g, "#9cc46e") + fringe(g, "#f4879f", "#d9607c") + gloss(g),
        mask: "#fde4d4",
        ears: (side) =>
            side === -1
                ? { outer: "#f4879f", inner: "#7cb35f", tip: "#d9607c", fur: "#fde4d4" }
                : { outer: "#3a3330", inner: "#f4879f", fur: "#fde4d4" },
        eyes: INK,
        sparkle: true,
        nose: "#56703c",
        top: (g) => crest(g, "#f8a0b4", "#d9607c"),
    },
    // ── Tenues Workyt animées ──
    // Foxy Or massif : lingot doré, reflet qui balaie la tête, étincelles
    "skin-or": {
        paint: (g) =>
            `<defs><linearGradient id="wk-or-g" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#ffe58a"/><stop offset=".55" stop-color="#f5c542"/><stop offset="1" stop-color="#c9921a"/></linearGradient></defs>` +
            `<rect x="-20" y="-20" width="140" height="140" fill="url(#wk-or-g)"/>` +
            shade(g, "#a8740f") +
            `<g transform="skewX(-20)"><rect class="wk-a wk-shine" x="-40" y="-20" width="12" height="140" fill="#fff" fill-opacity=".6"/></g>` +
            scatter(g, [[-0.6, -0.55], [0.65, -0.35], [0.55, 0.6]], (x, y) => `<g transform="translate(${f(x)} ${f(y)}) scale(${f(g.s)})">${star4("#fff", "wk-a wk-twinkle")}</g>`),
        mask: "#fff4cf",
        ears: { outer: "#f5c542", inner: "#ffe58a", tip: "#b8860b", fur: "#fff4cf" },
        eyes: INK,
        sparkle: true,
        nose: "#7a5208",
        top: (g) => crest(g, "#ffe58a", "#c9921a"),
        css:
            `.wk-shine{animation:wk-shine 3.6s cubic-bezier(.4,0,.2,1) infinite}@keyframes wk-shine{0%{translate:0 0}40%,100%{translate:200px 0}}` +
            TWINKLE,
    },
    // Foxy Arcade 8-bit : pixels, lignes d'écran cathodique qui défilent, cœur pixel qui sautille
    "skin-arcade": {
        paint: (g) => {
            let px = "";
            for (let x = Math.floor(g.cx - g.rx - 6); x < g.cx + g.rx + 6; x += 6) {
                for (let y = Math.floor(g.cy - g.ry - 6); y < g.cy + g.ry + 6; y += 6) {
                    if (((x + y) / 6) % 2 === 0) px += `<rect x="${x}" y="${y}" width="3" height="3" fill="#7a2a00" fill-opacity=".14"/>`;
                }
            }
            let scan = "";
            for (let y = -21; y < 124; y += 3) scan += `<path d="M-20 ${y}H120" stroke="#1a0a00" stroke-opacity=".1"/>`;
            return (
                fill("#ff7a2a") +
                px +
                `<rect x="${f(g.cx - g.rx * 0.62)}" y="${f(g.cy - g.ry * 0.72)}" width="${f(4 * g.s)}" height="${f(4 * g.s)}" fill="#fff" fill-opacity=".45"/>` +
                `<rect x="${f(g.cx - g.rx * 0.62 + 4 * g.s)}" y="${f(g.cy - g.ry * 0.72)}" width="${f(4 * g.s)}" height="${f(4 * g.s)}" fill="#fff" fill-opacity=".25"/>` +
                `<g class="wk-a wk-scan">${scan}</g>`
            );
        },
        mask: "#ffe9c9",
        ears: { outer: "#ff7a2a", inner: "#ffd2b0", tip: "#3a2e27", fur: "#ffe9c9" },
        eyes: INK,
        sparkle: true,
        nose: INK,
        top: (g) => {
            const top = g.crown(g.cx, g.rx * 0.25);
            const rows = [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];
            const c = 2.2;
            const cells = rows
                .flatMap((row, j) => [...row].map((ch, i) => (ch === "X" ? `<rect x="${f((i - 3.5) * c)}" y="${f((j - 6) * c)}" width="${c}" height="${c}" fill="${j === 1 && i === 1 ? "#fff" : "#ff3d6e"}"/>` : "")))
                .join("");
            return place(g.cx, top + 3 * g.s, g.s, `<g class="wk-a wk-bob">${cells}</g>`, [[-8, -14], [8, -14], [0, 0]]);
        },
        css:
            `.wk-scan{animation:wk-scan 1.4s linear infinite}@keyframes wk-scan{to{translate:0 3px}}` +
            `.wk-bob{animation:wk-bob 1s steps(1) infinite}@keyframes wk-bob{50%{translate:0 -1.5px}}`,
    },
    // Foxy Shérif : pelage fauve, bandana rouge, chapeau de cow-boy qui se soulève, étoile qui brille
    "skin-sherif": {
        paint: (g) => fill("#d9822b") + shade(g, "#a85d17") + gloss(g),
        mask: "#fbe6c8",
        ears: { outer: "#d9822b", inner: "#f3c08a", tip: "#5a3416", fur: "#fbe6c8" },
        eyes: INK,
        sparkle: true,
        nose: INK,
        detail: (g) => {
            const y = g.cy + g.ry * 0.66;
            const x = g.mouthX;
            return (
                `<path d="M-20 ${f(y)}H120V120H-20Z" fill="#c62f2a"/>` +
                `<path d="M${f(x - 9 * g.s)} ${f(y)}L${f(x)} ${f(y + 9 * g.s)}L${f(x + 9 * g.s)} ${f(y)}Z" fill="#a8231f"/>` +
                [-0.6, -0.2, 0.2, 0.6].map((u) => `<circle cx="${f(g.cx + u * g.rx)}" cy="${f(y + 3 * g.s)}" r="${f(0.9 * g.s)}" fill="#fff" fill-opacity=".85"/>`).join("")
            );
        },
        top: (g) => {
            const top = g.crown(g.cx, g.rx * 0.25);
            return place(
                g.cx,
                top + 6 * g.s,
                g.s,
                `<g class="wk-a wk-hat">` +
                    `<path d="M-12-3Q-13-17-6-18Q0-14 6-18Q13-17 12-3Z" fill="#a06a35"/>` +
                    `<path d="M-12.2-5Q0-2 12.2-5L12.6-8.5Q0-5.5-12.6-8.5Z" fill="#3a2e27"/>` +
                    `<path d="M-23 0Q-25-7-19-5.5Q0-1 19-5.5Q25-7 23 0Q0 6-23 0Z" fill="#8b5a2b"/>` +
                    `<path d="M-19-3Q0 1 19-3" fill="none" stroke="#5a3416" stroke-width="1" stroke-linecap="round"/>` +
                    `<g transform="translate(0 -12.5)">${star5(2.6, "#ffd23f")}</g>` +
                    `<g transform="translate(1.6 -14)">${star4("#fff", "wk-a wk-twinkle")}</g>` +
                    `</g>`,
                [[-25, 0], [25, 0], [0, -19]],
            );
        },
        css:
            `.wk-hat{transform-box:fill-box;transform-origin:50% 100%;animation:wk-hat 5s ease-in-out infinite}@keyframes wk-hat{0%,78%,100%{translate:0 0;rotate:0deg}84%{translate:0 -2px;rotate:-6deg}92%{translate:0 0;rotate:2deg}}` +
            TWINKLE,
    },
    // Foxy Jarl du Nord : renard roux, barbe tressée, casque à cornes, neige qui tombe
    "skin-jarl": {
        paint: (g) => {
            const flake = (u: number, delay: number, dur: number) =>
                `<g transform="translate(${f(g.cx + u * g.rx)} ${f(g.cy - g.ry - 4)})"><circle class="wk-a wk-snow" style="animation-delay:-${delay}s;animation-duration:${dur}s" r="${f(1.1 * g.s)}" fill="#fff"/></g>`;
            return fill("#c95f24") + shade(g, "#8f3d0a") + gloss(g) + flake(-0.7, 0, 5) + flake(-0.25, 2.1, 6) + flake(0.3, 3.7, 5.5) + flake(0.75, 1.2, 6.5);
        },
        mask: "#f6e3c4",
        ears: { outer: "#c95f24", inner: "#f0b07a", tip: "#4a2410", fur: "#f6e3c4" },
        eyes: INK,
        sparkle: true,
        nose: INK,
        detail: (g) => {
            const y = g.mouthY + 2.6 * g.s;
            const x = g.mouthX;
            const w = 11 * g.s;
            const braid = (bx: number) =>
                [0, 1, 2].map((i) => `<ellipse cx="${f(bx)}" cy="${f(y + (8 + i * 3.4) * g.s)}" rx="${f(1.9 * g.s)}" ry="${f(1.8 * g.s)}" fill="#e8c170" stroke="#b8862f" stroke-width=".6"/>`).join("");
            return (
                `<path d="M${f(x - w)} ${f(y)}Q${f(x)} ${f(y - 2 * g.s)} ${f(x + w)} ${f(y)}Q${f(x + w * 0.7)} ${f(y + 9 * g.s)} ${f(x)} ${f(y + 9 * g.s)}Q${f(x - w * 0.7)} ${f(y + 9 * g.s)} ${f(x - w)} ${f(y)}Z" fill="#e8c170"/>` +
                `<path d="M${f(x - w * 0.5)} ${f(y + 2 * g.s)}Q${f(x - w * 0.4)} ${f(y + 6 * g.s)} ${f(x - w * 0.2)} ${f(y + 8 * g.s)}M${f(x + w * 0.5)} ${f(y + 2 * g.s)}Q${f(x + w * 0.4)} ${f(y + 6 * g.s)} ${f(x + w * 0.2)} ${f(y + 8 * g.s)}" fill="none" stroke="#b8862f" stroke-width=".8" stroke-linecap="round"/>` +
                braid(x - 3.4 * g.s) +
                braid(x + 3.4 * g.s)
            );
        },
        top: (g) => {
            const top = g.crown(g.cx, g.rx * 0.3);
            return place(
                g.cx,
                top + 7 * g.s,
                g.s,
                `<path d="M-13-6Q-25-8-27-22Q-20-15-12-12Z" fill="#f3e6c8" stroke="#c9b48a" stroke-width=".8"/>` +
                    `<path d="M13-6Q25-8 27-22Q20-15 12-12Z" fill="#f3e6c8" stroke="#c9b48a" stroke-width=".8"/>` +
                    `<path d="M-15 0Q-15-17 0-17Q15-17 15 0Z" fill="#9aa7b4"/>` +
                    `<path d="M0-17V0" stroke="#7a8796" stroke-width="1.4"/>` +
                    `<path d="M-16 0.5H16V-4H-16Z" fill="#6b4a1f"/>` +
                    [-11, -5.5, 5.5, 11].map((x) => `<circle cx="${x}" cy="-1.75" r=".9" fill="#e8c170"/>`).join("") +
                    shine("M-9-12Q-6-15-2-15.5", 1.6, 0.6),
                [[-28, -22], [28, -22], [0, -17], [-16, 0], [16, 0]],
            );
        },
        css: `.wk-snow{animation:wk-snow 5s linear infinite}@keyframes wk-snow{0%{translate:0 0;opacity:0}10%{opacity:1}100%{translate:5px 80px;opacity:.2}}`,
    },
    // Foxy Sirop d'érable : rouge et blanc, feuille d'érable sur le front, tuque à pompon, feuilles qui tombent
    "skin-sirop": {
        paint: (g) => {
            const leaf = (u: number, delay: number, dur: number, c: string) =>
                `<g transform="translate(${f(g.cx + u * g.rx)} ${f(g.cy - g.ry - 4)})"><g class="wk-a wk-leaf" style="animation-delay:-${delay}s;animation-duration:${dur}s"><g transform="scale(${f(0.5 * g.s)})">${mapleLeaf(c)}</g></g></g>`;
            return (
                fill("#e0312b") +
                shade(g, "#a81f1a") +
                gloss(g) +
                leaf(-0.65, 0, 6, "#ffb547") +
                leaf(-0.1, 2.4, 7, "#f5891f") +
                leaf(0.5, 4.2, 6.5, "#ffd23f") +
                leaf(0.85, 1.3, 7.5, "#f5891f")
            );
        },
        mask: "#fff8f3",
        ears: { outer: "#e0312b", inner: "#fff8f3", tip: "#7a1410", fur: "#fff8f3" },
        eyes: INK,
        sparkle: true,
        nose: INK,
        detail: (g) => {
            const eyeTop = Math.min(...g.eyes.map((e) => e.cy - e.ry));
            return `<g transform="translate(${f(g.mouthX)} ${f(eyeTop - 5.5 * g.s)}) scale(${f(0.55 * g.s)})">${mapleLeaf("#fff8f3")}</g>`;
        },
        top: (g) => {
            const top = g.crown(g.cx, g.rx * 0.3);
            return place(
                g.cx,
                top + 7 * g.s,
                g.s,
                `<path d="M-15 0Q-15-16 0-16Q15-16 15 0Z" fill="#e0312b"/>` +
                    `<path d="M-13.8-7.5Q0-10 13.8-7.5L12.8-10.8Q0-13-12.8-10.8Z" fill="#fff8f3"/>` +
                    `<rect x="-16.5" y="-4.5" width="33" height="5.5" rx="2.5" fill="#fff8f3"/>` +
                    `<g transform="translate(0 -1.8) scale(.32)">${mapleLeaf("#e0312b")}</g>` +
                    `<circle class="wk-a wk-pom" cx="0" cy="-18.5" r="4.6" fill="#fff8f3"/>`,
                [[-17, 1], [17, 1], [0, -23]],
            );
        },
        css:
            `.wk-leaf{animation:wk-leaf 6s linear infinite}@keyframes wk-leaf{0%{translate:0 0;rotate:0deg;opacity:0}10%{opacity:1}100%{translate:-12px 82px;rotate:260deg;opacity:.2}}` +
            `.wk-pom{animation:wk-pom 2.4s ease-in-out infinite}@keyframes wk-pom{50%{translate:0 -1.2px}}`,
    },
};

/**
 * Frange en mèches pointues balayées sur le côté, qui s'arrête au-dessus des
 * yeux (dessinée dans la tête, donc découpée à sa forme).
 */
function fringe(g: Geometry, c: string, edge: string): string {
    const eyeTop = Math.min(...g.eyes.map((e) => e.cy - e.ry));
    const y = eyeTop - 2.5 * g.s;
    const lift = 5 * g.s;
    const x0 = g.cx - g.rx * 1.2;
    const n = 5;
    const w = (g.rx * 2.4) / n;
    const path = (dy: number) => {
        let d = `M${f(x0)} -20V${f(y - lift + dy)}`;
        for (let i = 0; i < n; i++) {
            const a = x0 + w * i;
            const tip = a + w * 0.75;
            d += `Q${f(a + w * 0.35)} ${f(y - 1 + dy)} ${f(tip)} ${f(y + dy)}`;
            d += `Q${f(tip + w * 0.05)} ${f(y - lift * 0.6 + dy)} ${f(a + w)} ${f(y - lift + dy)}`;
        }
        return d + `V-20Z`;
    };
    return `<path d="${path(1.4)}" fill="${edge}"/><path d="${path(0)}" fill="${c}"/>`;
}

/** Reflet blanc en haut à gauche de chaque œil. */
const sparkles = (g: Geometry) =>
    g.eyes
        .map((e) => {
            const r = clamp(Math.min(e.rx, e.ry) * 0.5, 0.6, 1.6);
            return `<circle cx="${f(e.cx - e.rx * 0.25)}" cy="${f(e.cy - e.ry * 0.45)}" r="${f(r)}" fill="#fff"/>`;
        })
        .join("");

function skinLayer(g: Geometry, def: SkinDef): Layer {
    const css = def.css ? `<style>${def.css}${REDUCED}</style>` : "";
    const ears = earLayer(g, def.ears);
    const tufts = def.mask ? cheekTufts(g, def.mask) : null;
    const top = def.top?.(g);
    return {
        // Oreilles et touffes dessinées SOUS la tête : sa forme recouvre leur
        // base, elles sortent du contour au lieu d'être collées dessus.
        inside:
            css +
            def.paint(g) +
            (def.mask ? foxMask(g, def.mask) : "") +
            (def.detail ? def.detail(g) : "") +
            (def.nose ? nose(g, def.nose) : ""),
        under: ears.svg + (tufts?.svg ?? ""),
        svg: `<g fill="${def.eyes}" ${def.eyeAttrs ?? ""}>${g.eyeShapes}</g>` + (def.sparkle ? sparkles(g) : "") + (top?.svg ?? ""),
        pts: [...(ears.pts ?? []), ...(tufts?.pts ?? []), ...(top?.pts ?? [])],
    };
}

/** Tenue animée (reflet, neige, néons…) : la boutique l'indique. */
export function isAnimatedAccessory(id: string): boolean {
    return Boolean(SKINS[id]?.css);
}

const SKIN_RENDERERS: Record<string, (g: Geometry) => Layer> = Object.fromEntries(
    Object.entries(SKINS).map(([id, def]) => [id, (g: Geometry) => skinLayer(g, def)]),
);

const RENDERERS: Partial<Record<AccessorySlot, Record<string, (g: Geometry) => Layer>>> = {
    skin: SKIN_RENDERERS,
    item: ITEMS,
    hair: HAIRS,
    hat: HATS,
    glasses: GLASSES,
    face: FACES,
    mark: MARKS,
};

/** Ordre des calques, du plus bas au plus haut. */
const LAYER_ORDER: AccessorySlot[] = ["skin", "face", "mark", "glasses", "hair", "hat", "item"];

/** Rayon utile : les avatars sont affichés dans un rond (rounded-full). */
const SAFE_RADIUS = 47;

/**
 * SVG détouré (fond transparent) : blobatar + accessoires.
 *
 * Si un accessoire sort du rond d'affichage (chapeau haut, visière), l'ensemble
 * est réduit et recentré juste assez pour qu'il rentre ; sinon l'avatar ne bouge pas.
 */
export function renderAvatarSvg(seed: string, look: AvatarLook = {}, size?: number): string {
    const hue = getAccessory(look.color)?.hue;
    const opts = hue !== undefined ? { hue } : {};
    const svg = blobatar(seed, { ...opts, background: false });
    const inner = svg.slice(svg.indexOf(">") + 1, svg.lastIndexOf("</svg>"));
    const dims = size ? ` width="${size}" height="${size}"` : "";

    const drawn = LAYER_ORDER.map((slot) => {
        const id = look[slot];
        return id ? RENDERERS[slot]?.[id] : undefined;
    }).filter((d): d is (g: Geometry) => Layer => Boolean(d));
    if (!drawn.length) {
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"${dims}>${inner}</svg>`;
    }

    const geo = geometry(seed, opts);
    const layers = drawn.map((d) => d(geo));
    const needsClip = layers.some((l) => l.clip || l.inside);
    const defs = needsClip ? `<defs><clipPath id="${geo.clipId}">${geo.clip}</clipPath></defs>` : "";
    const clipped = (svg: string) => `<g clip-path="url(#${geo.clipId})">${svg}</g>`;
    const body = layers.map((l) => (l.under ?? "") + (l.clip ? clipped(l.svg) : (l.inside ? clipped(l.inside) : "") + l.svg)).join("");

    let content = inner + body;
    const extra = layers.flatMap((l) => l.pts ?? []);
    if (extra.length) {
        const far = (ps: Pt[], c: Pt) => ps.reduce((m, [x, y]) => Math.max(m, Math.hypot(x - c[0], y - c[1])), 0);
        // La tête garde sa marge d'origine ; les accessoires doivent tenir dans le rond.
        const bodyLimit = Math.max(SAFE_RADIUS, far(geo.pts, [50, 50]));
        if (far(extra, [50, 50]) > SAFE_RADIUS) {
            const all = [...geo.pts, ...extra];
            const xs = all.map((p) => p[0]);
            const ys = all.map((p) => p[1]);
            const c: Pt = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
            const k = Math.min(1, SAFE_RADIUS / far(extra, c), bodyLimit / far(geo.pts, c));
            content = `<g transform="translate(50 50) scale(${k.toFixed(3)}) translate(${f(-c[0])} ${f(-c[1])})">${content}</g>`;
        }
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"${dims}>${defs}${content}</svg>`;
}

/** Avatars déjà calculés : un même auteur revient souvent dans une liste. */
const URI_CACHE = new Map<string, string>();
const URI_CACHE_MAX = 400;

/**
 * Data URI de l'avatar. `still` retire les animations (petites tailles, listes) :
 * à 24-32 px elles ne se voient pas mais coûtent un repaint à chaque image.
 *
 * Encodage minimal (guillemets simples, seuls % # < > { } échappés) : ~30 %
 * plus léger qu'encodeURIComponent, et toujours valide dans un src.
 */
export function renderAvatarUri(seed: string, look: AvatarLook = {}, opts: { still?: boolean } = {}): string {
    const key = `${seed}|${opts.still ? 1 : 0}|${LAYER_ORDER.map((s) => look[s] ?? "").join(",")}|${look.color ?? ""}`;
    const hit = URI_CACHE.get(key);
    if (hit) return hit;

    let svg = renderAvatarSvg(seed, look);
    if (opts.still) svg = svg.replace(/<style>[\s\S]*?<\/style>/g, "");
    const uri = `data:image/svg+xml,${svg.replace(/"/g, "'").replace(/[%#<>{}\n]/g, encodeURIComponent)}`;

    if (URI_CACHE.size >= URI_CACHE_MAX) URI_CACHE.delete(URI_CACHE.keys().next().value!);
    URI_CACHE.set(key, uri);
    return uri;
}
