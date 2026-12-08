/**
 * Coloration syntaxique partagée (leçons, exercices, quiz).
 *
 * Une seule instance lowlight et un seul jeu de classes CSS pour les trois
 * points de rendu du site :
 *  - les leçons, dont le contenu est du HTML injecté → transformateur hast
 *    `highlightCodeBlocks` appliqué dans le pipeline unified de lib/lessonHtml ;
 *  - les exercices et la description de cours, rendus par react-markdown →
 *    composant React `<CodeBlock>` ;
 *  - les quiz, qui affichent du code dans l'énoncé et la correction.
 *
 * lowlight est déjà une dépendance (utilisée par l'éditeur TipTap), donc le
 * balisage produit ici est exactement celui que l'éditeur écrit : les classes
 * `hljs-*` sont communes, le thème CSS (`code-block.css`) sert les deux.
 */

import { common, createLowlight } from "lowlight";

/** Instance partagée : aussi branchée dans l'éditeur Markdown (coloration pendant la saisie). */
export const lowlight = createLowlight(common);

/** Noeud hast minimal tel que produit par lowlight. */
export type HighlightNode =
    | { type: "text"; value: string }
    | {
          type: "element";
          tagName: string;
          properties?: { className?: string[] | string };
          children: HighlightNode[];
      };

/**
 * Alias usuels → identifiant lowlight.
 * Les élèves écrivent « py », « js », « c++ »… autant les accepter.
 */
const LANGUAGE_ALIASES: Record<string, string> = {
    js: "javascript",
    jsx: "javascript",
    node: "javascript",
    ts: "typescript",
    tsx: "typescript",
    py: "python",
    py3: "python",
    python3: "python",
    rb: "ruby",
    sh: "bash",
    shell: "bash",
    zsh: "bash",
    console: "bash",
    terminal: "bash",
    "c++": "cpp",
    cxx: "cpp",
    "c#": "csharp",
    cs: "csharp",
    html: "xml",
    htm: "xml",
    svg: "xml",
    yml: "yaml",
    md: "markdown",
    postgres: "sql",
    postgresql: "sql",
    mysql: "sql",
    text: "plaintext",
    txt: "plaintext",
    pseudo: "plaintext",
    pseudocode: "plaintext",
    nodejs: "javascript",
    "node.js": "javascript",
    kt: "kotlin",
    rs: "rust",
    golang: "go",
    "objective-c": "objectivec",
    vb: "vbnet",
    ino: "arduino",
};

/** Libellé affiché dans la barre du bloc. */
const LANGUAGE_LABELS: Record<string, string> = {
    javascript: "JavaScript",
    typescript: "TypeScript",
    python: "Python",
    java: "Java",
    c: "C",
    cpp: "C++",
    csharp: "C#",
    php: "PHP",
    ruby: "Ruby",
    go: "Go",
    rust: "Rust",
    swift: "Swift",
    kotlin: "Kotlin",
    scala: "Scala",
    bash: "Terminal",
    powershell: "PowerShell",
    sql: "SQL",
    json: "JSON",
    yaml: "YAML",
    xml: "HTML",
    css: "CSS",
    scss: "SCSS",
    less: "Less",
    markdown: "Markdown",
    r: "R",
    matlab: "MATLAB",
    perl: "Perl",
    lua: "Lua",
    dart: "Dart",
    plaintext: "Texte",
    objectivec: "Objective-C",
    vbnet: "VB.NET",
    arduino: "Arduino",
    graphql: "GraphQL",
    makefile: "Makefile",
    ini: "INI",
    diff: "Diff",
};

/**
 * Ramène une valeur brute (attribut `language-xxx`, saisie libre de l'auteur)
 * à un identifiant lowlight utilisable, ou `null` si le langage est inconnu.
 */
export function normalizeLanguage(raw?: string | null): string | null {
    if (!raw) return null;

    const cleaned = String(raw)
        .trim()
        .toLowerCase()
        .replace(/^language-/, "")
        .replace(/^lang-/, "");

    if (!cleaned) return null;

    const resolved = LANGUAGE_ALIASES[cleaned] ?? cleaned;
    return lowlight.registered(resolved) ? resolved : null;
}

/**
 * Langages qui ont un logo sur le S3 de Youss (workyt-learn/public/lang/<langage>.svg).
 * Générés et envoyés par scripts/build-lang-icons.mjs : garder les deux listes alignées.
 */
const LANGUAGE_ICONS = new Set([
    "python", "javascript", "typescript", "php", "xml", "css", "scss", "less", "c", "cpp",
    "csharp", "java", "kotlin", "swift", "go", "rust", "ruby", "perl", "lua", "r",
    "arduino", "bash", "sql", "json", "yaml", "markdown", "graphql",
]);

/** URL du logo d'un langage, ou null s'il n'en a pas (texte brut, langage rare…). */
export function getLanguageIcon(language: string | null): string | null {
    return language && LANGUAGE_ICONS.has(language) ? `https://s3.youss.dev/workyt-learn/public/lang/${language}.svg` : null;
}

/** Libellé lisible pour la barre du bloc (« Python », « Terminal »…). */
export function getLanguageLabel(language: string | null): string {
    if (!language) return "Code";
    return LANGUAGE_LABELS[language] ?? language.toUpperCase();
}

/**
 * Colorise du code et renvoie une ligne par `span.wk-code__line`.
 * Sans langage reconnu, le code n'est pas colorisé (mieux vaut ça qu'une
 * détection automatique fantaisiste), mais il est quand même découpé en lignes.
 */
export function highlightToHast(code: string, language: string | null): HighlightNode[] {
    let nodes: HighlightNode[] = [{ type: "text", value: code }];
    if (language) {
        try {
            nodes = (lowlight.highlight(language, code).children ?? []) as HighlightNode[];
        } catch {
            /* langage refusé par lowlight : texte brut */
        }
    }
    return splitLines(nodes);
}

type SpanNode = Extract<HighlightNode, { type: "element" }>;

/**
 * Découpe l'arbre coloré ligne par ligne (survol d'une ligne, commentaire mis
 * en avant). Une balise qui court sur plusieurs lignes — commentaire de bloc,
 * chaîne multiligne — est rouverte au début de chaque ligne.
 */
function splitLines(nodes: HighlightNode[]): HighlightNode[] {
    const lines: HighlightNode[][] = [[]];

    const wrap = (text: string, stack: SpanNode[]): HighlightNode =>
        stack.reduceRight<HighlightNode>(
            (child, el) => ({ type: "element", tagName: "span", properties: el.properties, children: [child] }),
            { type: "text", value: text }
        );

    const walk = (list: HighlightNode[], stack: SpanNode[]) => {
        for (const node of list) {
            if (node.type === "element") {
                walk(node.children ?? [], [...stack, node]);
                continue;
            }
            node.value.split("\n").forEach((part, i) => {
                if (i > 0) lines.push([]);
                if (part) lines[lines.length - 1].push(wrap(part, stack));
            });
        }
    };
    walk(nodes, []);

    // Les « \n » restent entre les lignes, hors des spans : la copie à la main
    // garde un seul retour par ligne (un span « bloc » en ajouterait un second).
    return lines.flatMap<HighlightNode>((children, i) => [
        ...(i > 0 ? [{ type: "text" as const, value: "\n" }] : []),
        { type: "element", tagName: "span", properties: { className: ["wk-code__line"] }, children },
    ]);
}

// ---------------------------------------------------------------------------
// Transformateur hast pour le contenu HTML des leçons
// ---------------------------------------------------------------------------

type HastElement = {
    type: string;
    tagName?: string;
    value?: string;
    properties?: Record<string, any>;
    children?: HastElement[];
};

/** Concatène le texte d'un sous-arbre hast. */
function extractText(node: HastElement): string {
    if (node.type === "text") return node.value ?? "";
    if (!node.children) return "";
    return node.children.map(extractText).join("");
}

/** Lit la classe `language-xxx` posée par TipTap sur le `<code>`. */
function readLanguage(node: HastElement): string | null {
    const raw = node.properties?.className;
    const classes = Array.isArray(raw) ? raw : String(raw ?? "").split(/\s+/);

    for (const cls of classes) {
        const language = normalizeLanguage(String(cls));
        if (language) return language;
    }
    return null;
}

/**
 * Remplace chaque `<pre><code>` du contenu d'une leçon par le bloc Workyt :
 * barre de titre (langage + bouton copier) et code colorisé.
 *
 * Le bouton est du HTML statique — l'écouteur est branché par délégation côté
 * client (voir `useCodeBlockCopy`), puisque ce contenu est injecté via
 * `dangerouslySetInnerHTML` et ne peut pas porter de composant React.
 */
export function highlightCodeBlocks(tree: HastElement): void {
    const walk = (node: HastElement): void => {
        if (!node.children) return;

        node.children.forEach((child, index) => {
            const isCodeBlock =
                child.type === "element" &&
                child.tagName === "pre" &&
                child.children?.some((c) => c.type === "element" && c.tagName === "code");

            if (!isCodeBlock) {
                walk(child);
                return;
            }

            const codeNode = child.children!.find(
                (c) => c.type === "element" && c.tagName === "code"
            )!;

            const language = readLanguage(codeNode);
            const code = extractText(codeNode).replace(/\n$/, "");

            codeNode.properties = {
                ...codeNode.properties,
                className: ["hljs", language ? `language-${language}` : "language-plaintext"],
            };
            codeNode.children = highlightToHast(code, language) as unknown as HastElement[];
            child.properties = { ...child.properties, className: ["wk-code__pre"] };

            node.children![index] = {
                type: "element",
                tagName: "div",
                properties: { className: ["wk-code"], "data-language": language ?? "plaintext" },
                children: [
                    {
                        type: "element",
                        tagName: "div",
                        properties: { className: ["wk-code__bar"] },
                        children: [
                            {
                                type: "element",
                                tagName: "span",
                                properties: { className: ["wk-code__lang"] },
                                children: [
                                    ...(getLanguageIcon(language)
                                        ? [
                                              {
                                                  type: "element" as const,
                                                  tagName: "img",
                                                  properties: {
                                                      className: ["wk-code__icon"],
                                                      src: getLanguageIcon(language),
                                                      alt: "",
                                                      width: 14,
                                                      height: 14,
                                                      loading: "lazy",
                                                  },
                                                  children: [],
                                              },
                                          ]
                                        : []),
                                    { type: "text" as const, value: getLanguageLabel(language) },
                                ],
                            },
                            {
                                type: "element",
                                tagName: "button",
                                properties: {
                                    type: "button",
                                    className: ["wk-code__copy"],
                                    "data-code-copy": "",
                                    "aria-label": "Copier le code",
                                },
                                children: [{ type: "text", value: "Copier" }],
                            },
                        ],
                    },
                    child,
                    {
                        type: "element",
                        tagName: "div",
                        properties: { className: ["wk-code__foot"] },
                        children: [
                            { type: "text", value: "Propulsé par " },
                            {
                                type: "element",
                                tagName: "span",
                                properties: { className: ["wk-code__brand"], role: "img", "aria-label": "Workyt" },
                                children: [],
                            },
                        ],
                    },
                ],
            };
        });
    };

    walk(tree);
}
