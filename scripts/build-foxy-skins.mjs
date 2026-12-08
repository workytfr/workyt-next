/**
 * Décline les poses de Foxy (public/foxy/*.svg) dans les skins de la boutique
 * (mêmes couleurs et accessoires que les avatars de src/lib/avatarLook.ts),
 * puis les envoie sur le S3 de Youss : aucune image dans le dépôt.
 *
 *   node scripts/build-foxy-skins.mjs            → fichiers + aperçu dans le dossier temporaire
 *   node --env-file=<fichier LEARN_*> scripts/build-foxy-skins.mjs --upload
 *                                                → envoi dans workyt-learn/public/foxy/<skin>/<pose>.svg
 *
 * Repères des poses (coordonnées internes) : yeux en (82,100) et (120,100),
 * nez vers (101,115), sommet de la tête en (101,44), ventre entre y=118 et 186.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const INK = "#1a1512";
const HEAD = "M101 44C142 44 158 86 156 132C154 176 130 194 100 194C68 194 46 174 46 132C46 86 64 44 101 44Z";
const EAR_L = "M60 84Q52 46 60 26Q82 36 96 50Z";
const EAR_R = "M142 84Q150 46 142 26Q120 36 106 50Z";
const BELLY = "M58 118Q78 140 101 122Q124 140 146 118Q150 178 101 186Q54 178 58 118Z";
const NOSE = 'd="M95 113Q101 110 107 113Q104 120 101 120Q98 120 95 113Z" fill="#1a1512"';
const EYES = [[82, 100], [120, 100]];

/** Petits motifs semés, en évitant les yeux, le nez et la bouche. */
const scatter = (spots, draw) =>
    spots
        .filter(([x, y]) => EYES.every(([ex, ey]) => Math.hypot(x - ex, y - ey) > 13) && !(Math.abs(x - 101) < 18 && y > 106 && y < 146))
        .map(([x, y]) => draw(x, y))
        .join("");

/** Frange en mèches pointues au-dessus des sourcils (découpée à la tête). */
const fringe = (c, edge) => {
    const tips = [[46, 70], [58, 80], [70, 66], [82, 79], [94, 64], [107, 78], [120, 63], [133, 77], [146, 64], [158, 74]];
    const d = `M40 30L162 30L162 ${tips.at(-1)[1]}` + tips.slice().reverse().map(([x, y]) => `L${x} ${y}`).join("") + "Z";
    return `<g clip-path="url(#HC)"><path d="${d}" fill="${c}" stroke="${edge}" stroke-width="2" stroke-linejoin="round"/><path d="M64 52Q90 40 118 46" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="4" stroke-linecap="round"/></g>`;
};

/** Pétale de cerisier. */
const petal = (x, y, r, c = "#f08fb2") => `<path transform="translate(${x} ${y}) rotate(${r})" d="M0-5Q4.5-3 0 5Q-4.5-3 0-5Z" fill="${c}"/>`;

/** Animations dans le SVG, coupées si l'utilisateur réduit les animations. */
const css = (rules) => `<style>${rules}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>`;
const TWINKLE = `.tw{transform-box:fill-box;transform-origin:center;animation:tw 2.2s ease-in-out infinite}@keyframes tw{0%,100%{opacity:0;scale:.4}50%{opacity:1;scale:1}}`;
/** Étincelle à 4 branches qui scintille. */
const twinkle = (x, y, k, delay) =>
    `<g transform="translate(${x} ${y}) scale(${k})"><path class="tw" style="animation-delay:-${delay}s" d="M0-3Q.5-.5 3 0Q.5 .5 0 3Q-.5 .5-3 0Q-.5-.5 0-3Z" fill="#ffd23f"/></g>`;
/** Étoile à 5 branches de rayon r. */
const star5 = (r, c) => {
    const pts = Array.from({ length: 10 }, (_, i) => {
        const a = (Math.PI / 5) * i - Math.PI / 2;
        const k = i % 2 ? r * 0.45 : r;
        return `${(Math.cos(a) * k).toFixed(2)} ${(Math.sin(a) * k).toFixed(2)}`;
    });
    return `<path d="M${pts.join("L")}Z" fill="${c}" stroke="#a8740f" stroke-width=".4" stroke-linejoin="round"/>`;
};
/** Feuille d'érable d'environ 12 unités. */
const mapleLeaf = (c) =>
    `<path d="M0-6L1.4-3.2L3.6-4L3-1.2L5.6-1.6L4.6 .6L6 1.6L2 3L2.4 4.6L.6 4.2L.6 6.4L-.6 6.4L-.6 4.2L-2.4 4.6L-2 3L-6 1.6L-4.6 .6L-5.6-1.6L-3-1.2L-3.6-4L-1.4-3.2Z" fill="${c}"/>`;

const SKINS = {
    tricolore: {
        label: "Foxy tricolore",
        grad: ["#f26a55", "#e8412f", "#b92a23"],
        earInner: ["#2f55d4", 0.9],
        mask: "#fbf8f3",
        tail: "#2f55d4",
        over: `<path d="M40 146Q101 170 162 146L162 160Q101 184 40 160Z" fill="#2f55d4"/><path d="M40 146Q101 170 162 146" fill="none" stroke="#fbf8f3" stroke-width="2" stroke-opacity=".7"/>`,
    },
    sable: {
        label: "Foxy des sables",
        grad: ["#f3cb7e", "#e2ad55", "#b97d33"],
        earInner: ["#8c5a24", 0.6],
        mask: "#f7e2b3",
        tail: "#fbecc8",
        under: [62, 150, 182]
            .map((y) => `<path d="M30 ${y}q10-6 20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0" fill="none" stroke="#f7d993" stroke-width="2.4" stroke-linecap="round" stroke-opacity=".75"/>`)
            .join(""),
        overTop:
            [[40, 70], [170, 48], [186, 150], [26, 120], [196, 96]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="#e2ad55" opacity=".75"/>`).join(""),
        nose: "#5b3a1c",
    },
    pasteque: {
        label: "Foxy pastèque",
        grad: ["#ff7a80", "#f0525a", "#d23b45"],
        ears: ["#3f9a4a", "#3f9a4a"],
        earInner: ["#9fd36b", 0.9],
        mask: null,
        tail: "#3f9a4a",
        over:
            scatter(
                [[72, 64], [101, 58], [130, 64], [60, 128], [142, 128], [74, 156], [128, 156], [101, 168], [66, 84], [136, 84]],
                (x, y) => `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="4.2" fill="${INK}" fill-opacity=".8" transform="rotate(${(x - 101) / 3} ${x} ${y})"/>`,
            ) +
            `<rect x="0" y="178" width="240" height="4" fill="#fbf3e4"/><rect x="0" y="182" width="240" height="5" fill="#9fd36b"/><rect x="0" y="187" width="240" height="60" fill="#3f9a4a"/>`,
        top: `<g transform="translate(101 48) scale(2.4)"><path d="M0 2Q-0.5-4 1.5-8" fill="none" stroke="#2f7a38" stroke-width="2.2" stroke-linecap="round"/><path d="M1.5-7C5-12 12-11 13-6C9-4 4-4 1.5-7Z" fill="#5db863"/><path d="M3-7C6-8 9-8 11-6.5" fill="none" stroke="#3f9a4a" stroke-width="1" stroke-linecap="round"/></g>`,
    },
    mecha: {
        label: "Foxy mécha",
        grad: ["#c9d5e1", "#93a6ba", "#6c8094"],
        earInner: ["#12324a", 0.85],
        mask: "#dfe6ee",
        tail: "#5fe6f5",
        under: `<rect x="0" y="0" width="240" height="78" fill="#b4c3d2"/><path d="M0 78H240M0 152H240" stroke="#6c8094" stroke-width="2"/><path d="M101 0V86" stroke="#6c8094" stroke-width="2"/>`,
        over: scatter([[62, 66], [140, 66], [64, 162], [138, 162]], (x, y) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#6c8094"/>`),
        // Visière sombre derrière les yeux, pupilles cyan
        face: `<rect x="66" y="89" width="70" height="22" rx="11" fill="#12324a"/>`,
        eyeWhite: "#12324a",
        pupil: "#6ff3ff",
        top: `<g transform="translate(101 46) scale(2.2)"><path d="M0 2V-9" stroke="#6c8094" stroke-width="2" stroke-linecap="round"/><circle cx="0" cy="-11" r="2.8" fill="#6ff3ff"/></g>`,
    },
    citrouille: {
        label: "Foxy citrouille",
        grad: ["#ffa443", "#f5891f", "#c9600b"],
        earInner: ["#ffcf66", 0.9],
        mask: null,
        tail: "#ffe08a",
        under:
            [66, 101, 136].map((x) => `<ellipse cx="${x}" cy="120" rx="16" ry="90" fill="#ffb25a" fill-opacity=".45"/>`).join("") +
            [83, 119].map((x) => `<path d="M${x} 30Q${x + (x - 101) * 0.5} 120 ${x} 210" fill="none" stroke="#c9600b" stroke-width="2.6"/>`).join(""),
        // Yeux sculptés et éclairés de l'intérieur
        eyeWhite: "#5a2a05",
        pupil: "#ffd23f",
        nose: "#5a2a05",
        top: `<g transform="translate(101 48) scale(2.2)"><path d="M-2.5 2L-2-6Q0-9 3-8L2.5 2Z" fill="#5b7a2a"/><path d="M2-6C6-7 7-3 10-4C12-4.6 12.5-7 11-8" fill="none" stroke="#5b7a2a" stroke-width="1.4" stroke-linecap="round"/><path d="M-2-3C-7-7-12-4-12 0C-8 0-4-0.5-2-3Z" fill="#6fa23a"/></g>`,
    },
    sakura: {
        label: "Foxy sakura",
        grad: ["#fde3ea", "#f9cfdc", "#e9a3bb"],
        earInner: ["#f08fb2", 0.8],
        mask: "#fff6f8",
        tail: "#ffffff",
        nose: "#dc584e",
        overTop: petal(30, 60, 20) + petal(186, 40, -30) + petal(200, 150, 60) + petal(20, 140, -50, "#f6b3c9"),
        top:
            `<g transform="translate(118 48) scale(2.2)">` +
            [0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-4" rx="2.6" ry="4" fill="#fbe3ea" stroke="#f08fb2" stroke-width=".5" transform="rotate(${a})"/>`).join("") +
            `<circle r="2" fill="#dc584e"/></g>`,
    },
    gamer: {
        label: "Foxy gamer",
        grad: ["#5f6676", "#454b58", "#2c3039"],
        earInner: ["#ff3d6e", 0.7],
        mask: "#c9ccd6",
        tail: "#ff3d6e",
        nose: "#ffffff",
        defs: `<linearGradient id="RGB" x1="0" x2="1"><stop offset="0" stop-color="#ff3d6e"/><stop offset=".5" stop-color="#3dd6ff"/><stop offset="1" stop-color="#7dff6a"/></linearGradient>`,
        over: `<path d="M0 158H240M0 166H240" stroke="url(#RGB)" stroke-width="3.2"/>`,
        // Casque gaming par-dessus la tête
        face: `<path d="M50 96Q50 34 101 34Q152 34 152 96" fill="none" stroke="#262a33" stroke-width="6" stroke-linecap="round"/><rect x="40" y="88" width="16" height="28" rx="7" fill="#262a33" stroke="url(#RGB)" stroke-width="2"/><rect x="146" y="88" width="16" height="28" rx="7" fill="#262a33" stroke="url(#RGB)" stroke-width="2"/><path d="M48 116Q52 138 76 140" fill="none" stroke="#262a33" stroke-width="3" stroke-linecap="round"/><circle cx="78" cy="140" r="3.6" fill="#ff3d6e"/>`,
        brows: "#e6e8ee",
    },
    costume: {
        label: "Foxy en costume",
        grad: ["#ffa55a", "#ff7a2a", "#f2600f"],
        earInner: ["#c9480a", 0.55],
        mask: "#fff3e2",
        tail: "#fff3e2",
        over:
            `<path d="M30 150Q101 166 172 150L172 240L30 240Z" fill="#1f3b73"/>` +
            `<path d="M82 154L101 192L120 154Z" fill="#fbf8f3"/>` +
            `<path d="M82 154L94 176L86 180Z M120 154L108 176L116 180Z" fill="#16305f"/>` +
            `<path d="M97 157H105L103.5 163L106 182L101 188L96 182L98.5 163Z" fill="#569dff"/><path d="M97 157H105L103.5 163H98.5Z" fill="#3d7fe0"/>` +
            `<circle cx="101" cy="196" r="2" fill="#0f2246"/>`,
    },
    pink: {
        label: "Foxy Pink",
        grad: ["#ff86b0", "#f45d93", "#d13d77"],
        earInner: ["#b52a62", 0.55],
        mask: "#ffd3e2",
        tail: "#ffd3e2",
        nose: "#8a1f4a",
        under: fringe("#ff80ae", "#d13d77"),
    },
    wame: {
        label: "Foxy WaMe",
        grad: ["#e2f1c6", "#cfe6a6", "#9cc46e"],
        ears: ["#f4879f", "#3a3330"],
        earInner: [["#7cb35f", "#f4879f"], 0.9],
        mask: "#fde4d4",
        tail: "#f4879f",
        nose: "#56703c",
        under: fringe("#f4879f", "#d9607c"),
    },
    // ── Tenues Workyt animées (l'animation tourne aussi dans une balise <img>) ──
    or: {
        label: "Foxy Or massif",
        grad: ["#ffe58a", "#f5c542", "#c9921a"],
        earInner: ["#b8860b", 0.5],
        mask: "#fff4cf",
        tail: "#fff4cf",
        nose: "#7a5208",
        defs: css(
            `.sh{animation:sh 3.6s cubic-bezier(.4,0,.2,1) infinite}@keyframes sh{0%{translate:0 0}40%,100%{translate:320px 0}}` + TWINKLE,
        ),
        under: `<g transform="skewX(-20)"><rect class="sh" x="-40" y="0" width="22" height="240" fill="#fff" fill-opacity=".5"/></g>`,
        overTop: [[30, 60, 2.6], [186, 44, 2], [200, 150, 1.6], [16, 130, 1.8]].map(([x, y, k], i) => twinkle(x, y, k, i * 0.5)).join(""),
    },
    arcade: {
        label: "Foxy Arcade 8-bit",
        grad: ["#ff9a4a", "#ff7a2a", "#e2611a"],
        earInner: ["#c9480a", 0.55],
        mask: "#ffe9c9",
        tail: "#ffe9c9",
        defs: css(`.scan{animation:scan 1.4s linear infinite}@keyframes scan{to{translate:0 6px}}.bob{animation:bob 1s steps(1) infinite}@keyframes bob{50%{translate:0 -4px}}`),
        under: (() => {
            let px = "";
            for (let x = 40; x < 200; x += 12) for (let y = 40; y < 200; y += 12) if (((x + y) / 12) % 2 === 0) px += `<rect x="${x}" y="${y}" width="6" height="6" fill="#7a2a00" fill-opacity=".14"/>`;
            return px;
        })(),
        over: (() => {
            let scan = "";
            for (let y = -6; y < 246; y += 6) scan += `<path d="M0 ${y}H240" stroke="#1a0a00" stroke-opacity=".08" stroke-width="2"/>`;
            return `<g class="scan">${scan}</g><rect x="70" y="58" width="9" height="9" fill="#fff" fill-opacity=".45"/><rect x="79" y="58" width="9" height="9" fill="#fff" fill-opacity=".25"/>`;
        })(),
        top: (() => {
            const rows = [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];
            const c = 5;
            const cells = rows
                .flatMap((row, j) => [...row].map((ch, i) => (ch === "X" ? `<rect x="${101 + (i - 3.5) * c}" y="${48 + (j - 6) * c}" width="${c}" height="${c}" fill="${j === 1 && i === 1 ? "#fff" : "#ff3d6e"}"/>` : "")))
                .join("");
            return `<g class="bob">${cells}</g>`;
        })(),
    },
    sherif: {
        label: "Foxy Shérif",
        grad: ["#eaa257", "#d9822b", "#a85d17"],
        earInner: ["#5a3416", 0.5],
        mask: "#fbe6c8",
        tail: "#fbe6c8",
        noEars: true,
        defs: css(
            `.hat{transform-box:fill-box;transform-origin:50% 100%;animation:hat 5s ease-in-out infinite}@keyframes hat{0%,78%,100%{translate:0 0;rotate:0deg}84%{translate:0 -1.8px;rotate:-6deg}92%{translate:0 0;rotate:2deg}}` + TWINKLE,
        ),
        over:
            `<path d="M30 146Q101 166 172 146L172 160Q101 180 30 160Z" fill="#c62f2a"/><path d="M82 156L101 184L120 156Z" fill="#a8231f"/>` +
            [56, 82, 120, 146].map((x) => `<circle cx="${x}" cy="${x < 101 ? 156 + (x - 30) / 12 : 156 + (172 - x) / 12}" r="2.2" fill="#fff" fill-opacity=".85"/>`).join(""),
        top:
            `<g transform="translate(101 60) scale(2.8)"><g class="hat">` +
            `<path d="M-12-3Q-13-17-6-18Q0-14 6-18Q13-17 12-3Z" fill="#a06a35" stroke="${INK}" stroke-width="1"/>` +
            `<path d="M-12.2-5Q0-2 12.2-5L12.6-8.5Q0-5.5-12.6-8.5Z" fill="#3a2e27"/>` +
            `<path d="M-23 0Q-25-7-19-5.5Q0-1 19-5.5Q25-7 23 0Q0 6-23 0Z" fill="#8b5a2b" stroke="${INK}" stroke-width="1"/>` +
            `<g transform="translate(0 -12.5)">${star5(2.6, "#ffd23f")}</g>` +
            `</g></g>` +
            twinkle(108, 22, 2.2, 0),
    },
    jarl: {
        label: "Foxy Jarl du Nord",
        grad: ["#e07a3e", "#c95f24", "#8f3d0a"],
        earInner: ["#f0b07a", 0.8],
        mask: "#f6e3c4",
        tail: "#f6e3c4",
        noEars: true,
        defs: css(`.snow{animation:snow 5s linear infinite}@keyframes snow{0%{translate:0 0;opacity:0}10%{opacity:1}100%{translate:12px 200px;opacity:.2}}`),
        overTop: [[20, -10, 0, 5], [60, -20, 2.1, 6], [150, -14, 3.7, 5.5], [200, -6, 1.2, 6.5], [110, -24, 4.4, 7], [226, 20, 2.8, 6]]
            .map(([x, y, d, t]) => `<circle class="snow" style="animation-delay:-${d}s;animation-duration:${t}s" cx="${x}" cy="${y}" r="3" fill="#cfe6f5"/>`)
            .join(""),
        over:
            `<path d="M80 138Q101 134 122 138Q120 160 101 162Q82 160 80 138Z" fill="#dda23c" stroke="#a8740f" stroke-width="1.6"/>` +
            `<path d="M90 144Q92 152 96 158M112 144Q110 152 106 158" fill="none" stroke="#a8740f" stroke-width="1.6" stroke-linecap="round"/>` +
            [95, 107].map((x) => [0, 1].map((i) => `<ellipse cx="${x}" cy="${166 + i * 7}" rx="3.6" ry="3.6" fill="#dda23c" stroke="#a8740f" stroke-width="1.4"/>`).join("")).join(""),
        top:
            `<g transform="translate(101 62) scale(3)">` +
            `<path d="M-13-6Q-25-8-27-22Q-20-15-12-12Z" fill="#f3e6c8" stroke="${INK}" stroke-width=".9"/>` +
            `<path d="M13-6Q25-8 27-22Q20-15 12-12Z" fill="#f3e6c8" stroke="${INK}" stroke-width=".9"/>` +
            `<path d="M-15 0Q-15-17 0-17Q15-17 15 0Z" fill="#9aa7b4" stroke="${INK}" stroke-width=".9"/>` +
            `<path d="M0-17V0" stroke="#7a8796" stroke-width="1.2"/>` +
            `<path d="M-16 .5H16V-4H-16Z" fill="#6b4a1f" stroke="${INK}" stroke-width=".9"/>` +
            [-11, -5.5, 5.5, 11].map((x) => `<circle cx="${x}" cy="-1.75" r=".9" fill="#e8c170"/>`).join("") +
            `<path d="M-9-12Q-6-15-2-15.5" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.4" stroke-linecap="round"/>` +
            `</g>`,
    },
    sirop: {
        label: "Foxy Sirop d'érable",
        grad: ["#ef5a4f", "#e0312b", "#a81f1a"],
        earInner: ["#fff8f3", 0.85],
        mask: "#fff8f3",
        tail: "#fff8f3",
        noEars: true,
        defs: css(
            `.leaf{animation:leaf 6s linear infinite}@keyframes leaf{0%{translate:0 0;rotate:0deg;opacity:0}10%{opacity:1}100%{translate:-24px 210px;rotate:300deg;opacity:.2}}` +
                `.pom{animation:pom 2.4s ease-in-out infinite}@keyframes pom{50%{translate:0 -1.3px}}`,
        ),
        overTop: [[24, -10, 0, 6, "#ffb547"], [80, -22, 2.4, 7, "#f5891f"], [170, -16, 4.2, 6.5, "#ffd23f"], [214, 0, 1.3, 7.5, "#f5891f"]]
            .map(([x, y, d, t, c]) => `<g transform="translate(${x} ${y})"><g class="leaf" style="animation-delay:-${d}s;animation-duration:${t}s"><g transform="scale(1.4)">${mapleLeaf(c)}</g></g></g>`)
            .join(""),
        top:
            `<g transform="translate(101 64) scale(3)">` +
            `<path d="M-15 0Q-15-16 0-16Q15-16 15 0Z" fill="#e0312b" stroke="${INK}" stroke-width=".9"/>` +
            `<path d="M-13.8-7.5Q0-10 13.8-7.5L12.8-10.8Q0-13-12.8-10.8Z" fill="#fff8f3"/>` +
            `<rect x="-16.5" y="-4.5" width="33" height="5.5" rx="2.5" fill="#fff8f3" stroke="${INK}" stroke-width=".9"/>` +
            `<g transform="translate(0 -1.8) scale(.32)">${mapleLeaf("#e0312b")}</g>` +
            `<circle class="pom" cx="0" cy="-18.5" r="4.6" fill="#fff8f3" stroke="${INK}" stroke-width=".9"/>` +
            `</g>`,
    },
};

function build(src, skin) {
    const n = src.match(/id="fg(\d+)"/)[1];
    let svg = src;
    const id = (s) => s.replaceAll("HC", `hc${n}`).replaceAll("RGB", `rgb${n}`);
    // Motifs limités à la tête et au corps (pas la queue)
    const inHead = (s) => (s ? `<g clip-path="url(#hc${n})">${id(s)}</g>` : "");

    // Dégradé du pelage + découpe « tête seule » pour les motifs
    const [a, b, c] = skin.grad;
    svg = svg.replace(
        /<linearGradient id="fg\d+"[\s\S]*?<\/linearGradient>/,
        `<linearGradient id="fg${n}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>` +
            `<clipPath id="hc${n}"><path d="${HEAD}"/></clipPath>` +
            (skin.defs ? id(skin.defs) : ""),
    );

    // Oreilles d'une autre couleur : on les repeint puis on redessine la tête par-dessus
    let ears = "";
    if (skin.ears) {
        ears = `<path d="${EAR_L}" fill="${skin.ears[0]}"/><path d="${EAR_R}" fill="${skin.ears[1]}"/><path d="${HEAD}" fill="url(#fg${n})"/>`;
    }
    svg = svg.replace(new RegExp(`(<rect width="240" height="240" fill="url\\(#fg${n}\\)"/>)`), `$1${ears}${inHead(skin.under)}`);

    // Intérieur des oreilles (une couleur, ou une par oreille)
    const [inner, op] = skin.earInner;
    svg = svg.replace(
        /<path d="M60 80Q56 52 60 36Q74 44 86 54Z M142 80Q146 52 142 36Q128 44 116 54Z" fill="#c9480a" opacity=".55"\/>/,
        Array.isArray(inner)
            ? `<path d="M60 80Q56 52 60 36Q74 44 86 54Z" fill="${inner[0]}" opacity="${op}"/><path d="M142 80Q146 52 142 36Q128 44 116 54Z" fill="${inner[1]}" opacity="${op}"/>`
            : `<path d="M60 80Q56 52 60 36Q74 44 86 54Z M142 80Q146 52 142 36Q128 44 116 54Z" fill="${inner}" opacity="${op}"/>`,
    );

    // Bout de la queue + masque du ventre
    svg = svg.replace(/(<path d="M190 92C[^"]*" fill=")#fff3e2"/, `$1${skin.tail}"`);
    svg = svg.replace(
        `<path d="${BELLY}" fill="#fff3e2" opacity=".92"/>`,
        (skin.mask ? `<path d="${BELLY}" fill="${skin.mask}" opacity=".92"/>` : "") + inHead(skin.over),
    );

    // Juste après la découpe : visière, casque, accessoire du sommet (les objets des poses passent devant)
    const top = src.includes('d="M58 48L104 30L150 48L104 64Z"') ? "" : skin.top ?? ""; // diplôme : la toque prend la place
    // Chapeau qui couvre la tête : on retire les oreilles (sinon elles le traversent)
    if (skin.noEars && top) {
        svg = svg
            .replace('<path d="M60 84Q52 46 60 26Q82 36 96 50ZM142 84Q150 46 142 26Q120 36 106 50Z"/>', "")
            .replace(/<path d="M(?:60|142) 80Q[^"]*"[^>]*\/>/g, "");
    }
    svg = svg.replace(/(<g clip-path="url\(#fc\d+\)">[\s\S]*?filter="url\(#gr\d+\)"[^>]*\/>\s*<\/g>)/, `${id(skin.overTop ?? "")}$1${id(skin.face ?? "")}${top}`);

    if (skin.eyeWhite) svg = svg.replace(/(<circle cx="(?:82|120)" cy="100" r="7" fill=")#fff"/g, `$1${skin.eyeWhite}"`);
    if (skin.pupil) svg = svg.replace(/(<circle cx="(?:8[0-6]|1[12]\d)" cy="\d+(?:\.\d+)?" r="3\.2" fill=")#1a1512"/g, `$1${skin.pupil}"`);
    if (skin.nose) svg = svg.replace(NOSE, NOSE.replace(INK, skin.nose));
    if (skin.brows) svg = svg.replace(/(<path d="M(?:74 86|118 84)[^"]*" fill="none" stroke=")#1a1512"/g, `$1${skin.brows}"`);
    return svg;
}

// ── Actions propres à chaque skin ──
// Le corps vient de la pose « bonjour » (sans ses bras) ; chaque action dessine
// ses bras et ses objets. back = derrière Foxy, front = devant.
const LINE = `fill="none" stroke-linecap="round" stroke-linejoin="round"`;
const arm = (d) => `<path d="${d}" ${LINE} stroke="${INK}" stroke-width="3.2"/>`;
const paw = (x, y, r) =>
    `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-7 2C-9 -6 -3 -10 2 -9C8 -9 10 -3 8 3C6 8 -4 9 -7 2Z" fill="#fff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M-2 -9L-4 -14M3 -9L3 -15" ${LINE} stroke="${INK}" stroke-width="2.6"/></g>`;
const LEFT_DOWN = arm("M50 128Q40 150 36 168") + paw(36, 172, 200);
const RIGHT_WAVE =
    arm("M152 126Q176 104 182 74") + paw(184, 68, 15) + `<path d="M196 52Q202 60 200 70M204 44Q212 56 210 70" ${LINE} stroke="${INK}" stroke-width="2.6"/>`;
const half = (r, cy, fill, extra = "") => `<path d="M${101 - r} ${cy}A${r} ${r} 0 0 0 ${101 + r} ${cy}Z" fill="${fill}" ${extra}/>`;
const heart = (x, y, s, c) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 4C-6-1-8-4-6-7C-4-10 0-9 0-6C0-9 4-10 6-7C8-4 6-1 0 4Z" fill="${c}"/>`;

const sparkle = (x, y, s, c) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-6Q1-1 6 0Q1 1 0 6Q-1 1-6 0Q-1-1 0-6Z" fill="${c}"/>`;
const flower = (x, y, c) =>
    `<g transform="translate(${x} ${y})">` +
    [0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-5" rx="3.6" ry="5" fill="${c}" stroke="${INK}" stroke-width="1.6" transform="rotate(${a})"/>`).join("") +
    `<circle r="3.4" fill="#ffd23f" stroke="${INK}" stroke-width="1.6"/></g>`;
const BERET = `<path d="M68 52Q70 30 101 30Q134 30 136 50Q120 58 101 56Q82 58 68 52Z" fill="#2a2d3a" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M101 30L103 22" ${LINE} stroke="${INK}" stroke-width="3.4"/>`;
const ARMS_UP = arm("M52 126Q30 104 30 78") + paw(28, 72, -20) + arm("M150 126Q172 104 172 78") + paw(174, 72, 20);

// Deux scènes par skin. Le premier nom de chaque liste reste stable (déjà utilisé).
const ACTIONS = {
    sable: [
        {
            name: "ramasse-sable",
            alt: "Foxy des sables ramasse du sable",
            front:
                // Tas de sable, pelle qui creuse, seau plein
                `<path d="M-8 216Q10 182 42 190Q66 196 80 216Z" fill="#f0c46e" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` +
                `<path d="M8 206q6-3 12 0M38 200q6-3 12 0M56 210q6-3 12 0" ${LINE} stroke="#b97d33" stroke-width="2"/>` +
                [[8, 172], [20, 164], [-2, 182], [14, 152]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#e2ad55"/>`).join("") +
                `<path d="M40 170L24 192" ${LINE} stroke="#8c5a24" stroke-width="5"/>` +
                `<path d="M12 186L34 196L27 214L4 204Z" fill="#7f93a8" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>` +
                `<path d="M10 188Q22 174 34 194Z" fill="#e2ad55" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>` +
                arm("M50 128Q42 150 40 166") + paw(40, 170, 200) +
                `<path d="M146 188L182 188L177 214L151 214Z" fill="#e8412f" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` +
                `<path d="M146 188Q164 174 182 188Z" fill="#f0c46e" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>` +
                `<path d="M148 196H180" stroke="#fff" stroke-width="3" stroke-opacity=".6"/>` +
                `<path d="M148 188Q164 160 180 188" ${LINE} stroke="${INK}" stroke-width="2.4"/>` +
                arm("M152 128Q166 150 164 168") + paw(164, 172, 170),
        },
        {
            name: "chateau",
            alt: "Foxy des sables construit un château de sable",
            front:
                // Château : deux tours basses, un donjon, un drapeau
                `<path d="M34 152V134" ${LINE} stroke="${INK}" stroke-width="2.4"/><path d="M34 134L50 139L34 144Z" fill="#e8412f" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>` +
                `<path d="M-2 214V176H2V170H7V176H11V170H16V176H20V160H24V152H29V160H33V152H38V160H42V152H47V160H50V176H54V170H58V176H62V170H66V214Z" fill="#f0c46e" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` +
                `<path d="M28 214V198Q34 190 40 198V214Z" fill="#8c5a24"/><rect x="6" y="186" width="5" height="7" rx="2" fill="#8c5a24"/><rect x="54" y="186" width="5" height="7" rx="2" fill="#8c5a24"/>` +
                `<path d="M-6 214Q30 206 70 214" ${LINE} stroke="#b97d33" stroke-width="2"/>` +
                arm("M50 128Q48 150 58 162") + paw(60, 166, 160) +
                `<path d="M150 212H176" ${LINE} stroke="#8c5a24" stroke-width="5"/><path d="M174 204L192 206L192 216L174 216Z" fill="#7f93a8" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>` +
                RIGHT_WAVE,
        },
    ],
    pasteque: [
        {
            name: "croque",
            alt: "Foxy pastèque croque une tranche de pastèque",
            front:
                half(38, 140, "#3f9a4a", `stroke="${INK}" stroke-width="3" stroke-linejoin="round"`) +
                half(33, 140, "#9fd36b") +
                half(30, 140, "#f0525a") +
                [[86, 150], [101, 158], [116, 150], [94, 146], [108, 146]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2" ry="3.2" fill="${INK}"/>`).join("") +
                `<path d="M63 140H139" ${LINE} stroke="${INK}" stroke-width="3"/>` +
                arm("M52 130Q56 150 68 152") + paw(70, 152, 110) +
                arm("M150 130Q146 150 134 152") + paw(132, 152, -110),
        },
        {
            name: "pasteque-geante",
            alt: "Foxy pastèque soulève une pastèque géante",
            front:
                `<ellipse cx="101" cy="22" rx="50" ry="28" fill="#3f9a4a" stroke="${INK}" stroke-width="3"/>` +
                [-30, -10, 10, 30].map((u) => `<path d="M${101 + u} -4Q${101 + u * 1.5} 22 ${101 + u} 48" ${LINE} stroke="#2f7a38" stroke-width="5"/>`).join("") +
                `<path d="M70 8Q84 0 98 2" ${LINE} stroke="#9fd36b" stroke-width="4" stroke-opacity=".8"/>` +
                arm("M52 126Q34 92 56 48") + paw(58, 44, 10) +
                arm("M150 126Q168 92 146 48") + paw(144, 44, -10) +
                `<path d="M30 70l-8-4M28 84l-9 0M172 70l8-4M174 84l9 0" ${LINE} stroke="${INK}" stroke-width="2.6"/>`,
        },
    ],
    mecha: [
        {
            name: "repare",
            alt: "Foxy mécha répare avec une clé",
            front:
                // Engrenage à la main, clé levée, étincelles
                `<g transform="translate(26 196)">` +
                [0, 45, 90, 135].map((a) => `<rect x="-3.5" y="-17" width="7" height="34" rx="1.5" fill="#93a6ba" stroke="${INK}" stroke-width="2.4" transform="rotate(${a})"/>`).join("") +
                `<circle r="12.5" fill="#93a6ba"/><circle r="12.5" fill="none" stroke="${INK}" stroke-width="2.6"/><circle r="4.5" fill="#fff" stroke="${INK}" stroke-width="2.4"/></g>` +
                LEFT_DOWN +
                `<g transform="translate(184 86) rotate(20)"><rect x="-4.5" y="-46" width="9" height="48" rx="4.5" fill="#c9d5e1" stroke="${INK}" stroke-width="2.6"/>` +
                `<path d="M-5-44L-14-52Q-18-64-10-72L-5-62H5L10-72Q18-64 14-52L5-44Z" fill="#c9d5e1" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/></g>` +
                arm("M152 126Q174 112 180 92") + paw(182, 88, 15) +
                `<path d="M222 8l6-6M228 22h8M214 0v-8" ${LINE} stroke="#ffd23f" stroke-width="3"/>` + sparkle(232, 36, 0.8, "#6ff3ff"),
        },
        {
            name: "decolle",
            alt: "Foxy mécha décolle avec ses réacteurs",
            back:
                `<path d="M14 120h22M8 140h20M176 120h22M182 140h20" ${LINE} stroke="#93a6ba" stroke-width="3"/>`,
            front:
                // Réacteurs sous les pieds
                [86, 116].map((x) =>
                    `<path d="M${x - 8} 214Q${x} 240 ${x + 8} 214Z" fill="#ff7a2a"/><path d="M${x - 4} 214Q${x} 230 ${x + 4} 214Z" fill="#ffd23f"/>`,
                ).join("") +
                `<rect x="72" y="206" width="22" height="8" rx="3" fill="#6c8094" stroke="${INK}" stroke-width="2.4"/><rect x="108" y="206" width="22" height="8" rx="3" fill="#6c8094" stroke="${INK}" stroke-width="2.4"/>` +
                ARMS_UP + sparkle(16, 40, 1, "#6ff3ff") + sparkle(190, 30, 1.2, "#6ff3ff"),
        },
    ],
    citrouille: [
        {
            name: "bonbons",
            alt: "Foxy citrouille récolte des bonbons",
            back: `<path transform="translate(26 20)" d="M0 0Q-6-8-16-6Q-12-2-14 4Q-8 0-4 4Q-2 0 0 2Q2 0 4 4Q8 0 14 4Q12-2 16-6Q6-8 0 0Z" fill="#3a2e27"/>`,
            front:
                `<circle cx="22" cy="178" r="5" fill="#f45d93" stroke="${INK}" stroke-width="2"/><circle cx="34" cy="176" r="5" fill="#3dd6ff" stroke="${INK}" stroke-width="2"/><circle cx="46" cy="179" r="5" fill="#7dff6a" stroke="${INK}" stroke-width="2"/>` +
                `<path d="M10 182Q8 214 34 214Q60 214 58 182Z" fill="#f5891f" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` +
                `<path d="M22 190l4 6l4-6ZM38 190l4 6l4-6Z" fill="#5a2a05"/><path d="M24 202q10 8 20 0q-10 4-20 0Z" fill="#5a2a05"/>` +
                `<path d="M10 182Q34 150 58 182" ${LINE} stroke="${INK}" stroke-width="2.4"/>` +
                arm("M50 128Q40 146 36 160") + paw(34, 164, 190) +
                `<path d="M186 66L194 34" ${LINE} stroke="#fff" stroke-width="5"/><path d="M186 66L194 34" ${LINE} stroke="${INK}" stroke-width="1.4"/>` +
                `<circle cx="196" cy="26" r="11" fill="#ff80ae" stroke="${INK}" stroke-width="2.6"/><path d="M196 26m-6 0a6 6 0 1 0 6-6a3 3 0 1 0 3 3" ${LINE} stroke="#fff" stroke-width="2.4"/>` +
                arm("M152 126Q176 104 182 74") + paw(184, 70, 15),
        },
        {
            name: "sorciere",
            noTop: true, // le chapeau remplace la tige
            noEars: true, // et cache les oreilles
            alt: "Foxy citrouille en chapeau de sorcière lance un sort",
            front:
                `<path d="M72 46Q90 22 98 -4Q102 -14 116 -12Q108 -6 108 6Q112 26 130 46Z" fill="#3a2350" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` +
                `<path d="M80 32H122L127 44H75Z" fill="#f5891f" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><rect x="96" y="33" width="10" height="10" rx="1.5" fill="#ffd23f" stroke="${INK}" stroke-width="2"/>` +
                `<path d="M98 4Q100 -4 106 -8" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>` +
                `<ellipse cx="101" cy="51" rx="48" ry="8" fill="#3a2350" stroke="${INK}" stroke-width="3"/>` +
                LEFT_DOWN +
                `<path d="M184 70L206 34" ${LINE} stroke="#3a2e27" stroke-width="4"/>` +
                sparkle(210, 26, 1.6, "#ffd23f") + sparkle(226, 46, 0.9, "#ffd23f") + sparkle(196, 8, 0.8, "#ffcf66") +
                arm("M152 126Q176 104 182 76") + paw(184, 70, 15),
        },
    ],
    sakura: [
        {
            name: "petales",
            alt: "Foxy sakura attrape des pétales de cerisier",
            front:
                [[20, 40, 20], [44, 14, -30], [160, 10, 60], [190, 40, -20], [214, 78, 40], [6, 96, 70], [200, 130, -60], [12, 150, 10], [100, 6, 30], [130, 22, -40]]
                    .map(([x, y, r], i) => petal(x, y, r, i % 2 ? "#f6b3c9" : "#f08fb2"))
                    .join("") +
                ARMS_UP + petal(28, 56, 15) + petal(176, 56, -15),
        },
        {
            name: "ombrelle",
            alt: "Foxy sakura se promène sous une ombrelle",
            front:
                LEFT_DOWN +
                `<path d="M124 0L174 112" ${LINE} stroke="#8f3d0a" stroke-width="3"/>` +
                `<path d="M44 46Q120 -26 200 40Q182 32 164 42Q146 32 128 44Q108 34 88 46Q68 38 44 46Z" fill="#f9cfdc" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` +
                `<path d="M122 4L88 46M122 4L128 44M122 4L164 42" ${LINE} stroke="#e9a3bb" stroke-width="2"/>` +
                `<circle cx="122" cy="4" r="3.4" fill="#dc584e" stroke="${INK}" stroke-width="2"/>` +
                arm("M152 128Q166 122 170 112") + paw(172, 108, 30) +
                petal(22, 70, 20) + petal(214, 80, -30) + petal(206, 150, 50, "#f6b3c9") + petal(10, 130, -40, "#f6b3c9"),
        },
    ],
    gamer: [
        {
            name: "manette",
            alt: "Foxy gamer joue à la manette",
            back: [[20, 40, "#ff3d6e"], [190, 24, "#3dd6ff"], [206, 54, "#7dff6a"], [8, 70, "#3dd6ff"]].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="8" height="8" fill="${c}"/>`).join(""),
            front:
                `<path d="M70 152Q101 146 132 152Q146 154 148 170Q150 186 138 186Q130 186 124 174L78 174Q72 186 64 186Q52 186 54 170Q56 154 70 152Z" fill="#262a33" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` +
                `<path d="M74 158V170M68 164H80" ${LINE} stroke="#c9ccd6" stroke-width="3.4"/>` +
                `<circle cx="128" cy="160" r="3" fill="#ff3d6e"/><circle cx="135" cy="166" r="3" fill="#3dd6ff"/><circle cx="121" cy="166" r="3" fill="#7dff6a"/><circle cx="128" cy="172" r="3" fill="#ffd23f"/>` +
                `<path d="M92 157H110" stroke="url(#RGB)" stroke-width="3" stroke-linecap="round"/>` +
                arm("M52 130Q46 160 58 174") + paw(62, 178, 150) +
                arm("M150 130Q156 160 144 174") + paw(140, 178, -150),
        },
        {
            name: "trophee",
            alt: "Foxy gamer brandit son trophée",
            back: [[20, 40, "#ff3d6e"], [36, 16, "#7dff6a"], [8, 90, "#3dd6ff"], [222, 70, "#ff3d6e"]].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="8" height="8" fill="${c}"/>`).join(""),
            front:
                LEFT_DOWN +
                `<path d="M172 20H204V30Q204 50 188 52Q172 50 172 30Z" fill="#ffd23f" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` +
                `<path d="M172 26Q162 26 164 36Q166 42 174 42M204 26Q214 26 212 36Q210 42 202 42" ${LINE} stroke="${INK}" stroke-width="2.6"/>` +
                `<path d="M185 52V60H191V52Z" fill="#e0a92a" stroke="${INK}" stroke-width="2.4"/><rect x="178" y="60" width="20" height="7" rx="2" fill="#262a33" stroke="${INK}" stroke-width="2.4"/>` +
                `<path d="M180 26Q180 40 186 44" ${LINE} stroke="#fff" stroke-width="2.6" stroke-opacity=".7"/>` +
                sparkle(220, 10, 1, "#ffd23f") + sparkle(160, 4, 0.8, "#3dd6ff") +
                arm("M152 126Q176 104 182 74") + paw(186, 70, 15),
        },
    ],
    costume: [
        {
            name: "presente",
            alt: "Foxy en costume présente un graphique",
            back:
                `<path d="M180 96L170 214M222 96L230 214" ${LINE} stroke="#8f3d0a" stroke-width="4"/>` +
                `<rect x="160" y="30" width="74" height="66" rx="4" fill="#fff" stroke="${INK}" stroke-width="3"/>` +
                [[170, 20], [186, 32], [202, 44], [218, 56]].map(([x, h]) => `<rect x="${x}" y="${86 - h}" width="11" height="${h}" rx="1.5" fill="#569dff"/>`).join("") +
                `<path d="M168 76L190 60L206 66L226 40" ${LINE} stroke="#ff6a1a" stroke-width="3"/><path d="M216 40H226V50" ${LINE} stroke="#ff6a1a" stroke-width="3"/>`,
            front:
                `<rect x="14" y="182" width="42" height="28" rx="4" fill="#8f3d0a" stroke="${INK}" stroke-width="3"/><path d="M14 194H56" stroke="${INK}" stroke-width="2"/><rect x="31" y="190" width="8" height="7" rx="1" fill="#ffd23f" stroke="${INK}" stroke-width="1.6"/>` +
                `<path d="M28 182Q35 170 42 182" ${LINE} stroke="${INK}" stroke-width="2.6"/>` +
                arm("M50 128Q40 152 36 168") + paw(35, 172, 200) +
                `<path d="M178 104L206 60" ${LINE} stroke="#3a2e27" stroke-width="3"/>` +
                arm("M152 126Q166 118 172 108") + paw(175, 104, 40),
        },
        {
            name: "micro",
            alt: "Foxy en costume chante au micro sur scène",
            back:
                `<path d="M76 -24H126L196 214H6Z" fill="#fff2b8" opacity=".55"/>` +
                `<path d="M24 60V40L36 36V56" ${LINE} stroke="#569dff" stroke-width="3"/><circle cx="21" cy="61" r="4" fill="#569dff"/><circle cx="33" cy="57" r="4" fill="#569dff"/>` +
                `<path d="M206 40V20" ${LINE} stroke="#3d7fe0" stroke-width="3"/><circle cx="203" cy="41" r="4" fill="#3d7fe0"/><path d="M206 20Q214 24 212 32" ${LINE} stroke="#3d7fe0" stroke-width="3"/>`,
            front:
                arm("M50 126Q26 104 22 76") + paw(20, 70, -15) +
                `<path d="M134 148L122 134" ${LINE} stroke="#3a2e27" stroke-width="5"/>` +
                `<circle cx="118" cy="128" r="8" fill="#8a8f9c" stroke="${INK}" stroke-width="2.6"/><path d="M112 126H124M114 131H122" ${LINE} stroke="${INK}" stroke-width="1.4"/>` +
                arm("M150 130Q152 150 138 152") + paw(136, 150, -110),
        },
    ],
    tricolore: [
        {
            name: "baguette",
            alt: "Foxy tricolore en béret avec sa baguette",
            front:
                BERET +
                `<g transform="translate(46 170) rotate(-68)"><rect x="-40" y="-8" width="80" height="16" rx="8" fill="#e0a458" stroke="${INK}" stroke-width="2.6"/>` +
                [-24, -6, 12, 28].map((x) => `<path d="M${x} -4l6 8" ${LINE} stroke="#a8692c" stroke-width="2.4"/>`).join("") +
                `</g>` +
                arm("M50 128Q42 150 40 166") + paw(40, 170, 200) +
                `<path d="M184 70L188 14" ${LINE} stroke="#8f3d0a" stroke-width="3"/>` +
                `<path d="M188 14h12v24h-12Z" fill="#2f55d4"/><path d="M200 14h12v24h-12Z" fill="#fff"/><path d="M212 14h12v24h-12Z" fill="#e8412f"/><rect x="188" y="14" width="36" height="24" fill="none" stroke="${INK}" stroke-width="2.4"/>` +
                arm("M152 126Q176 104 182 76") + paw(184, 70, 15),
        },
        {
            name: "croissant",
            alt: "Foxy tricolore prend son petit-déjeuner : croissant et café",
            front:
                BERET +
                `<g transform="translate(26 62)">` +
                [[-17, 8, 6, 5, 40], [17, 8, 6, 5, -40], [-10, 2, 8, 7, 25], [10, 2, 8, 7, -25], [0, 0, 10, 8, 0]]
                    .map(([x, y, rx, ry, r]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#e0a458" stroke="${INK}" stroke-width="2.4" transform="rotate(${r} ${x} ${y})"/>`)
                    .join("") +
                `<path d="M-4-4Q0-6 4-4" ${LINE} stroke="#fff3e2" stroke-width="2"/></g>` +
                arm("M50 126Q30 110 28 88") + paw(28, 82, -10) +
                `<path d="M184 138Q180 130 186 124M194 136Q190 128 196 122" ${LINE} stroke="#c9ccd6" stroke-width="2.4"/>` +
                `<path d="M176 146H204L200 172H180Z" fill="#fff" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M177 150H203" stroke="#6b3a12" stroke-width="3"/>` +
                `<path d="M177 152Q167 152 169 160Q171 166 179 165" ${LINE} stroke="${INK}" stroke-width="2.6"/>` +
                `<path d="M180 158H200" stroke="#2f55d4" stroke-width="3"/>` +
                arm("M152 128Q158 150 164 156") + paw(168, 158, 80),
        },
    ],
    pink: [
        {
            name: "chewing-gum",
            alt: "Foxy Pink fait une bulle de chewing-gum",
            front:
                `<circle cx="101" cy="140" r="21" fill="#ff9ec2" stroke="#d13d77" stroke-width="2.6"/><path d="M89 130a12 12 0 0 1 8-5" ${LINE} stroke="#fff" stroke-width="3"/>` +
                heart(30, 44, 1.6, "#f45d93") + heart(178, 30, 1.3, "#ff80ae") + heart(16, 92, 1, "#ff80ae") +
                LEFT_DOWN + RIGHT_WAVE,
        },
        {
            name: "glace",
            alt: "Foxy Pink en lunettes de soleil mange une glace",
            front:
                `<rect x="68" y="90" width="28" height="20" rx="9" fill="#2a1a24" stroke="${INK}" stroke-width="2.4"/><rect x="106" y="90" width="28" height="20" rx="9" fill="#2a1a24" stroke="${INK}" stroke-width="2.4"/>` +
                `<path d="M96 98Q101 94 106 98" ${LINE} stroke="${INK}" stroke-width="2.6"/><path d="M74 96l6-3M112 96l6-3" ${LINE} stroke="#fff" stroke-width="2.2" stroke-opacity=".7"/>` +
                LEFT_DOWN +
                `<path d="M166 74L192 74L179 102Z" fill="#e0a458" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M172 80L184 92M184 78L176 90" ${LINE} stroke="#a8692c" stroke-width="1.6"/>` +
                `<circle cx="172" cy="66" r="10" fill="#ff9ec2" stroke="${INK}" stroke-width="2.6"/><circle cx="187" cy="66" r="10" fill="#fff3e2" stroke="${INK}" stroke-width="2.6"/><circle cx="180" cy="54" r="10" fill="#f45d93" stroke="${INK}" stroke-width="2.6"/>` +
                `<circle cx="182" cy="42" r="4" fill="#e8412f" stroke="${INK}" stroke-width="2"/>` +
                heart(24, 50, 1.4, "#f45d93") + heart(214, 110, 1, "#ff80ae") +
                arm("M152 126Q172 116 176 104") + paw(179, 102, 10),
        },
    ],
    wame: [
        {
            name: "arrose",
            alt: "Foxy WaMe arrose une plante",
            front:
                // Pot et pousse, à droite sous la queue
                `<path d="M194 196C188 182 194 172 200 168C204 176 202 188 198 196Z" fill="#7cb35f" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M202 196C206 180 218 176 222 178C220 188 214 194 204 196Z" fill="#9fd36b" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>` +
                `<path d="M184 194H220L216 214H188Z" fill="#c4500f" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M182 194H222V200H182Z" fill="#e2761a" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>` +
                [[208, 138], [214, 152], [204, 160], [212, 172]].map(([x, y]) => `<path transform="translate(${x} ${y})" d="M0-4Q3 0 3 2A3 3 0 0 1-3 2Q-3 0 0-4Z" fill="#3dd6ff"/>`).join("") +
                LEFT_DOWN +
                `<path d="M190 134L206 124" ${LINE} stroke="#d9607c" stroke-width="5"/><rect x="202" y="117" width="11" height="9" rx="2" fill="#d9607c" stroke="${INK}" stroke-width="2" transform="rotate(35 207 121)"/>` +
                `<rect x="164" y="122" width="30" height="24" rx="5" fill="#f4879f" stroke="${INK}" stroke-width="3"/><path d="M168 130H190" stroke="#fff" stroke-width="2.4" stroke-opacity=".6" stroke-linecap="round"/>` +
                `<path d="M170 122Q179 104 188 122" ${LINE} stroke="${INK}" stroke-width="3"/>` +
                arm("M152 126Q168 120 176 112") + paw(179, 110, 30),
        },
        {
            name: "bouquet",
            alt: "Foxy WaMe offre un bouquet de fleurs",
            front:
                `<path d="M42 132L52 168M56 126L54 168M70 132L56 168" ${LINE} stroke="#5b8a3a" stroke-width="2.6"/>` +
                `<path d="M46 146Q36 140 34 132Q44 132 48 142Z" fill="#9fd36b" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>` +
                flower(40, 128, "#fff") + flower(56, 118, "#f4879f") + flower(72, 130, "#fff") +
                `<path d="M40 150H72L58 184H54Z" fill="#f4879f" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M46 162H66" stroke="#fff" stroke-width="2.4" stroke-opacity=".7"/>` +
                arm("M52 130Q50 150 58 160") + paw(60, 162, 150) +
                heart(176, 36, 1.4, "#f4879f") + heart(206, 60, 1, "#d9607c") +
                RIGHT_WAVE,
        },
    ],
};

// Scènes des tenues Workyt animées
const pixels = (rows, x0, y0, c, colors) =>
    rows
        .flatMap((row, j) => [...row].map((ch, i) => (ch !== "." ? `<rect x="${x0 + i * c}" y="${y0 + j * c}" width="${c}" height="${c}" fill="${colors[ch]}"/>` : "")))
        .join("");
const note = (x, y, c) => `<path d="M${x} ${y}V${y - 16}L${x + 10} ${y - 19}V${y - 3}" ${LINE} stroke="${c}" stroke-width="2.6"/><circle cx="${x - 3}" cy="${y}" r="3.6" fill="${c}"/><circle cx="${x + 7}" cy="${y - 3}" r="3.6" fill="${c}"/>`;

Object.assign(ACTIONS, {
    or: [
        {
            name: "tresor",
            alt: "Foxy Or massif ouvre un coffre au trésor",
            front:
                `<path d="M-6 178Q-6 150 28 150Q62 150 62 178Z" fill="#a06a35" stroke="${INK}" stroke-width="3" stroke-linejoin="round" transform="rotate(-18 -6 178)"/>` +
                [[4, 176], [16, 170], [28, 174], [40, 168], [50, 176], [22, 164], [36, 160]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#f5c542" stroke="#a8740f" stroke-width="2"/>`).join("") +
                `<rect x="-6" y="178" width="68" height="36" rx="3" fill="#8b5a2b" stroke="${INK}" stroke-width="3"/><path d="M-6 192H62" stroke="#f5c542" stroke-width="4"/><rect x="22" y="186" width="12" height="12" rx="2" fill="#f5c542" stroke="${INK}" stroke-width="2"/>` +
                twinkle(14, 150, 2.4, 0) + twinkle(52, 146, 1.8, 0.9) +
                arm("M50 128Q46 150 50 162") + paw(52, 166, 170) +
                `<circle cx="187" cy="50" r="11" fill="#f5c542" stroke="${INK}" stroke-width="2.6"/><circle cx="187" cy="50" r="6.5" fill="none" stroke="#a8740f" stroke-width="2"/>` +
                twinkle(206, 34, 2, 0.4) +
                arm("M152 126Q176 104 182 76") + paw(184, 70, 15),
        },
        {
            name: "medaille",
            alt: "Foxy Or massif fête sa médaille d'or",
            front:
                `<path d="M84 140L101 170L118 140L110 140L101 158L92 140Z" fill="#2f55d4" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>` +
                `<circle cx="101" cy="178" r="12" fill="#f5c542" stroke="${INK}" stroke-width="2.6"/><g transform="translate(101 178)">${star5(7, "#ffe58a")}</g>` +
                ARMS_UP +
                twinkle(14, 40, 2.2, 0) + twinkle(190, 36, 2.6, 0.8) + twinkle(214, 120, 1.6, 1.4),
        },
    ],
    arcade: [
        {
            name: "borne",
            alt: "Foxy Arcade 8-bit joue sur une borne d'arcade",
            back:
                `<path d="M-14 214V44Q-14 32-2 32H44Q56 32 56 44V214Z" fill="#3a2350" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` +
                `<rect x="-6" y="56" width="54" height="44" rx="4" fill="#12324a" stroke="${INK}" stroke-width="2.4"/>` +
                pixels(["..X...X..", "...XXX...", "..XXXXX..", ".XX.X.XX.", ".XXXXXXX.", "..X...X.."], 1, 62, 4, { X: "#7dff6a" }) +
                `<rect x="-6" y="56" width="54" height="44" rx="4" fill="#3dd6ff" fill-opacity=".12"/>` +
                `<path d="M-14 120H56V134H-14Z" fill="#262a33" stroke="${INK}" stroke-width="2.4"/>` +
                `<circle cx="34" cy="126" r="3.4" fill="#3dd6ff"/><circle cx="44" cy="126" r="3.4" fill="#ffd23f"/>`,
            front:
                `<path d="M12 126V112" ${LINE} stroke="${INK}" stroke-width="3"/><circle cx="12" cy="108" r="5.5" fill="#ff3d6e" stroke="${INK}" stroke-width="2.4"/>` +
                arm("M50 128Q30 128 16 114") + paw(14, 112, -40) +
                RIGHT_WAVE,
        },
        {
            name: "piece",
            alt: "Foxy Arcade 8-bit attrape une pièce pixel",
            front:
                `<g class="bob">` +
                pixels(["..XXXX..", ".XYYYYX.", "XYYXYYYX", "XYYXYYYX", "XYYXYYYX", "XYYXYYYX", ".XYYYYX.", "..XXXX.."], 166, 12, 5, { X: "#a8740f", Y: "#ffd23f" }) +
                `</g>` +
                pixels(["X.X", ".X.", "X.X"], 210, 60, 4, { X: "#3dd6ff" }) + pixels(["X.X", ".X.", "X.X"], 150, 4, 4, { X: "#ff3d6e" }) +
                LEFT_DOWN +
                arm("M152 126Q176 104 182 76") + paw(184, 70, 15),
        },
    ],
    sherif: [
        {
            name: "lasso",
            alt: "Foxy Shérif fait tourner son lasso",
            front:
                css(`.spin{transform-box:fill-box;transform-origin:center;animation:spin 1.1s ease-in-out infinite}@keyframes spin{50%{scale:.5 1}}`) +
                LEFT_DOWN +
                `<path d="M184 70Q190 50 196 34" ${LINE} stroke="#c9a26b" stroke-width="3.2"/>` +
                `<ellipse class="spin" cx="196" cy="26" rx="28" ry="9" fill="none" stroke="#c9a26b" stroke-width="3.4"/>` +
                arm("M152 126Q176 104 182 76") + paw(184, 70, 15),
        },
        {
            name: "etoile",
            alt: "Foxy Shérif montre son étoile de shérif",
            front:
                `<g transform="translate(101 160)">${star5(22, "#ffd23f")}<circle r="7" fill="#f5c542" stroke="#a8740f" stroke-width="1.6"/></g>` +
                twinkle(128, 140, 2.4, 0) +
                arm("M52 130Q56 150 74 160") + paw(76, 160, 110) +
                arm("M150 130Q146 150 128 160") + paw(126, 160, -110),
        },
    ],
    jarl: [
        {
            name: "cor",
            alt: "Foxy Jarl du Nord souffle dans son cor",
            front:
                `<path d="M112 132Q140 140 160 120Q172 108 176 90L196 100Q188 126 168 140Q142 156 114 142Z" fill="#f3e6c8" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` +
                `<path d="M138 140L144 128M158 130L156 116" ${LINE} stroke="#b8862f" stroke-width="3"/>` +
                `<ellipse cx="186" cy="95" rx="11" ry="6" transform="rotate(26 186 95)" fill="#e8c170" stroke="${INK}" stroke-width="2.6"/>` +
                note(206, 70, "#2f55d4") + note(186, 40, "#2f55d4") +
                `<path d="M204 100l14 2M200 112l12 8" ${LINE} stroke="#9aa7b4" stroke-width="2.6"/>` +
                LEFT_DOWN +
                arm("M152 128Q154 146 144 146") + paw(142, 144, -100),
        },
        {
            name: "bouclier",
            alt: "Foxy Jarl du Nord avec son bouclier rond",
            front:
                arm("M50 128Q40 150 38 166") +
                `<circle cx="34" cy="168" r="32" fill="#a06a35" stroke="${INK}" stroke-width="3"/>` +
                `<path d="M14 144V192M34 136V200M54 144V192" stroke="#7a4a20" stroke-width="2"/>` +
                `<circle cx="34" cy="168" r="27" fill="none" stroke="#9aa7b4" stroke-width="4"/>` +
                `<circle cx="34" cy="168" r="8" fill="#9aa7b4" stroke="${INK}" stroke-width="2.4"/>` +
                RIGHT_WAVE,
        },
    ],
    sirop: [
        {
            name: "crepes",
            alt: "Foxy Sirop d'érable avec une pile de crêpes au sirop",
            front:
                arm("M50 128Q40 150 38 158") + paw(38, 160, 180) +
                `<ellipse cx="38" cy="154" rx="30" ry="6" fill="#fff" stroke="${INK}" stroke-width="2.6"/>` +
                [148, 140, 132].map((y) => `<ellipse cx="38" cy="${y}" rx="22" ry="6" fill="#e0a458" stroke="${INK}" stroke-width="2.2"/>`).join("") +
                `<path d="M20 130Q38 122 56 130Q54 138 50 140Q48 146 46 140Q36 136 26 140Q24 146 22 138Z" fill="#b8621b" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>` +
                `<rect x="33" y="120" width="10" height="7" rx="1.5" fill="#ffe58a" stroke="${INK}" stroke-width="1.6"/>` +
                RIGHT_WAVE,
        },
        {
            name: "hockey",
            alt: "Foxy Sirop d'érable joue au hockey",
            front:
                `<path d="M58 136L150 204" ${LINE} stroke="#8b5a2b" stroke-width="6"/><path d="M146 200L152 210L182 210L184 202Z" fill="#262a33" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>` +
                `<path d="M88 158L98 166" stroke="#fff" stroke-width="6"/>` +
                `<ellipse cx="208" cy="210" rx="11" ry="4.6" fill="#1a1512"/><path d="M188 200h-10M192 192h-8" ${LINE} stroke="#9aa7b4" stroke-width="2.4"/>` +
                arm("M50 128Q58 146 72 148") + paw(74, 148, 100) +
                arm("M152 128Q140 160 120 176") + paw(118, 178, -130),
        },
    ],
});

/** Foxy de la pose « bonjour » dans le skin, bras retirés, avec l'action à la place. */
function buildAction(skin, action) {
    let svg = build(readFileSync("public/foxy/bonjour.svg", "utf8"), action.noTop ? { ...skin, top: undefined } : skin);
    // Oreilles retirées de la silhouette (donc aussi leur intérieur, découpé avec elle)
    if (action.noEars) {
        svg = svg
            .replace('<path d="M60 84Q52 46 60 26Q82 36 96 50ZM142 84Q150 46 142 26Q120 36 106 50Z"/>', "")
            .replace(/<path d="M(?:60|142) 80Q[^"]*"[^>]*\/>/g, "");
    }
    const n = svg.match(/id="fg(\d+)"/)[1];
    const id = (s) => (s ?? "").replaceAll("RGB", `rgb${n}`);
    const cut = svg.indexOf('<path d="M50 128Q40 150 36 168"');
    const body = svg.slice(0, cut).replace(/(<g transform="rotate\([^"]*\)">)/, `$1${id(action.back)}`);
    return `${body}${id(action.front)}\n</g>\n</g></svg>`;
}

const upload = process.argv.includes("--upload");
const outDir = join(tmpdir(), "workyt-foxy-skins");
const poses = readdirSync("public/foxy").filter((f) => f.endsWith(".svg")).map((f) => f.slice(0, -4));

let s3 = null;
if (upload) {
    for (const v of ["LEARN_ENDPOINT", "LEARN_ACCESS_KEY", "LEARN_SECRET_KEY"]) {
        if (!process.env[v]) throw new Error(`Variable manquante : ${v}`);
    }
    s3 = new S3Client({
        region: process.env.LEARN_REGION || "fr-shiftek",
        endpoint: process.env.LEARN_ENDPOINT,
        forcePathStyle: true,
        requestChecksumCalculation: "WHEN_REQUIRED",
        responseChecksumValidation: "WHEN_REQUIRED",
        credentials: { accessKeyId: process.env.LEARN_ACCESS_KEY, secretAccessKey: process.env.LEARN_SECRET_KEY },
    });
}

const onlyActions = process.argv.includes("--actions");
// --only=or,arcade : ne traiter que ces skins
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7).split(",");
let preview = `<!doctype html><meta charset="utf-8"><title>Foxy · skins</title><style>body{margin:0;padding:24px;background:#fdfaf4;font:14px Montserrat,sans-serif;color:#1a1512}h2{font:600 18px 'Funnel Display',sans-serif;margin:24px 0 8px}.row{display:flex;flex-wrap:wrap;gap:8px}img{width:120px;height:auto;background:#fff;border:1px solid #e6e0d6;border-radius:10px}img.act{width:240px;border-color:#ff6a1a}</style>`;
let count = 0;
for (const [key, skin] of Object.entries(SKINS)) {
    if (only && !only.includes(key)) continue;
    mkdirSync(join(outDir, key), { recursive: true });
    preview += `<h2>${skin.label} <small>(${key})</small></h2><div class="row">`;
    const jobs = ACTIONS[key].map((action) => [action.name, buildAction(skin, action), "act"]);
    if (!onlyActions) for (const pose of poses) jobs.push([pose, build(readFileSync(`public/foxy/${pose}.svg`, "utf8"), skin), ""]);
    for (const [name, svg, cls] of jobs) {
        count++;
        writeFileSync(join(outDir, key, `${name}.svg`), svg);
        preview += `<img class="${cls}" title="${name}" src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}">`;
        if (s3) {
            try {
                await s3.send(new PutObjectCommand({
                    Bucket: process.env.LEARN_BUCKET || "workyt-learn",
                    Key: `public/foxy/${key}/${name}.svg`,
                    Body: svg,
                    ContentType: "image/svg+xml",
                    CacheControl: "public, max-age=604800",
                }));
            } catch (err) {
                const h = err.$response?.headers ?? {};
                console.error(`Échec sur ${key}/${name} : HTTP ${err.$metadata?.httpStatusCode} ${err.name} | règle ${h["x-ydev-rule-id"] ?? "?"}`);
                process.exit(1);
            }
            // Espacé : au-delà d'environ 200 requêtes rapprochées, Cloudflare bloque l'IP
            await new Promise((r) => setTimeout(r, 300));
        }
    }
    preview += "</div>";
    if (s3) console.log("envoyé", key);
}
writeFileSync(join(outDir, "apercu.html"), preview);
console.log(`${count} Foxy générés dans ${outDir}${upload ? " et envoyés sur le S3" : " (ajoute --upload pour les envoyer)"}`);
