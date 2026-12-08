/**
 * Logos des langages affichés dans la barre des blocs de code (CodeBlock + leçons).
 * Générés depuis react-icons (Simple Icons, Font Awesome, Tabler), couleurs
 * officielles des marques (ajustées quand elles seraient illisibles sur le papier
 * Workyt), puis envoyés sur le S3 de Youss : aucune image dans le dépôt.
 *
 *   node scripts/build-lang-icons.mjs                         → aperçu dans un dossier temporaire
 *   node --env-file=<fichier LEARN_*> scripts/build-lang-icons.mjs --upload
 *                                                             → envoi dans workyt-learn/public/lang/
 *
 * Servis ensuite à https://s3.youss.dev/workyt-learn/public/lang/<langage>.svg
 * (voir LANGUAGE_ICONS dans src/lib/codeHighlight.ts, à tenir à jour avec ICONS).
 * Clés = identifiants renvoyés par normalizeLanguage().
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const INK = "#1a1512";
const ICONS = {
    python: ["si", "SiPython", "#3776AB"],
    javascript: ["si", "SiJavascript", "#F7DF1E", { backing: INK }],
    typescript: ["si", "SiTypescript", "#3178C6"],
    php: ["si", "SiPhp", "#777BB4"],
    xml: ["si", "SiHtml5", "#E34F26"],
    css: ["si", "SiCss3", "#1572B6"],
    scss: ["si", "SiSass", "#CC6699"],
    less: ["si", "SiLess", "#1D365D"],
    c: ["si", "SiC", "#283593"],
    cpp: ["si", "SiCplusplus", "#00599C"],
    csharp: ["si", "SiDotnet", "#512BD4"],
    java: ["fa", "FaJava", "#E76F00"],
    kotlin: ["si", "SiKotlin", "#7F52FF"],
    swift: ["si", "SiSwift", "#F05138"],
    go: ["si", "SiGo", "#00ADD8"],
    rust: ["si", "SiRust", INK],
    ruby: ["si", "SiRuby", "#CC342D"],
    perl: ["si", "SiPerl", "#39457E"],
    lua: ["si", "SiLua", "#2C2D72"],
    r: ["si", "SiR", "#276DC3"],
    arduino: ["si", "SiArduino", "#00878F"],
    bash: ["si", "SiGnubash", "#4EAA25"],
    sql: ["tb", "TbDatabase", "#c24a0a"],
    json: ["si", "SiJson", INK],
    yaml: ["si", "SiYaml", "#CB171E"],
    markdown: ["si", "SiMarkdown", INK],
    graphql: ["si", "SiGraphql", "#E10098"],
};

const sources = {};
const read = (pack) => (sources[pack] ??= readFileSync(join("node_modules/react-icons", pack, "index.mjs"), "utf8"));

function iconTree(pack, name) {
    const src = read(pack);
    // « export function SiPython (props) { » : le nom suivi d'un espace évite SiPythonanywhere
    const start = src.indexOf(`function ${name} (props)`);
    if (start < 0) throw new Error(`Icône introuvable : ${pack}/${name}`);
    const from = src.indexOf("GenIcon(", start) + "GenIcon(".length;
    const to = src.indexOf("})(props)", from) + 1;
    return JSON.parse(src.slice(from, to));
}

const attrs = (a, color) =>
    Object.entries(a)
        .filter(([k]) => k !== "role")
        .map(([k, v]) => `${k === "viewBox" ? k : k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())}="${v === "currentColor" ? color : v}"`)
        .join(" ");

const render = (node, color) =>
    `<${node.tag} ${attrs(node.attr, color)}>${(node.child || []).map((c) => render(c, color)).join("")}</${node.tag}>`;

const upload = process.argv.includes("--upload");
const outDir = join(tmpdir(), "workyt-lang-icons");
mkdirSync(outDir, { recursive: true });

let s3 = null;
if (upload) {
    for (const v of ["LEARN_ENDPOINT", "LEARN_ACCESS_KEY", "LEARN_SECRET_KEY"]) {
        if (!process.env[v]) throw new Error(`Variable manquante : ${v}`);
    }
    // Même configuration que scripts/upload-public-to-s3.mjs (pare-feu de Youss)
    s3 = new S3Client({
        region: process.env.LEARN_REGION || "fr-shiftek",
        endpoint: process.env.LEARN_ENDPOINT,
        forcePathStyle: true,
        requestChecksumCalculation: "WHEN_REQUIRED",
        responseChecksumValidation: "WHEN_REQUIRED",
        credentials: { accessKeyId: process.env.LEARN_ACCESS_KEY, secretAccessKey: process.env.LEARN_SECRET_KEY },
    });
}

for (const [lang, [pack, name, color, opts = {}]] of Object.entries(ICONS)) {
    const tree = iconTree(pack, name);
    const stroked = tree.attr.stroke === "currentColor";
    const svgAttrs = { xmlns: "http://www.w3.org/2000/svg", ...tree.attr };
    if (!stroked) svgAttrs.fill = color;
    // Logo JS : lettres en creux → fond encre derrière pour retrouver le « JS » noir officiel
    const backing = opts.backing ? `<rect x="3" y="3" width="18" height="18" fill="${opts.backing}"/>` : "";
    const body = tree.child.map((c) => render(c, color)).join("");
    const svg = `<svg ${attrs(svgAttrs, color)}>${backing}${body}</svg>
`;
    writeFileSync(join(outDir, `${lang}.svg`), svg);

    if (s3) {
        try {
            await s3.send(new PutObjectCommand({
                Bucket: process.env.LEARN_BUCKET || "workyt-learn",
                Key: `public/lang/${lang}.svg`,
                Body: svg,
                ContentType: "image/svg+xml",
                CacheControl: "public, max-age=604800",
            }));
            console.log("envoyé", lang);
        } catch (err) {
            const h = err.$response?.headers ?? {};
            console.error(`Échec sur ${lang} : HTTP ${err.$metadata?.httpStatusCode} ${err.name} | règle ${h["x-ydev-rule-id"] ?? "?"} | cf-ray ${h["cf-ray"] ?? "?"}`);
            process.exit(1);
        }
        // Espacé : au-delà d'environ 200 requêtes rapprochées, Cloudflare bloque l'IP
        await new Promise((r) => setTimeout(r, 300));
    }
}
console.log(`${Object.keys(ICONS).length} logos générés dans ${outDir}${upload ? " et envoyés sur le S3" : " (ajoute --upload pour les envoyer)"}`);
