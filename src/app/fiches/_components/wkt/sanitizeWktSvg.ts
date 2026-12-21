/**
 * Nettoyage des pages SVG d'un fichier .wkt avant de les insérer dans le site.
 *
 * Le .wkt est téléversé par un membre : on ne lui fait pas confiance. On relit le
 * SVG et on ne garde que ce que Workyt Ultra sait produire (liste blanche
 * d'éléments et d'attributs). Tout le reste disparaît : scripts, gestionnaires
 * `on*`, `style`, liens externes, `foreignObject`… Les `id` sont préfixés pour ne
 * pas entrer en collision avec ceux de la page ni d'une autre page de la fiche.
 */

const SVG_NS = "http://www.w3.org/2000/svg";
const XLINK_NS = "http://www.w3.org/1999/xlink";

const ELEMENTS = new Set([
    "svg", "g", "rect", "path", "line", "circle", "ellipse", "polygon", "polyline",
    "text", "tspan", "image", "defs", "clipPath", "linearGradient", "radialGradient",
    "stop", "pattern", "marker", "title",
]);

const ATTRIBUTES = new Set([
    "x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry", "fx", "fy",
    "width", "height", "viewBox", "preserveAspectRatio", "transform", "d", "points",
    "fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-opacity",
    "stroke-dasharray", "stroke-dashoffset", "stroke-linecap", "stroke-linejoin",
    "stroke-miterlimit", "opacity", "clip-path", "clip-rule", "paint-order",
    "font-family", "font-size", "font-weight", "font-style", "text-anchor",
    "dominant-baseline", "baseline-shift", "letter-spacing", "word-spacing",
    "text-decoration", "dx", "dy", "rotate", "xml:space", "offset", "stop-color",
    "stop-opacity", "gradientUnits", "gradientTransform", "spreadMethod",
    "patternUnits", "patternContentUnits", "patternTransform", "markerWidth",
    "markerHeight", "markerUnits", "refX", "refY", "orient", "marker-start",
    "marker-mid", "marker-end", "id", "class", "href", "xlink:href",
]);

const DATA_ATTRIBUTES = new Set(["data-wk-id", "data-wk-kind", "data-wk-box", "data-wk-for", "data-wk-nom", "data-wk-type", "data-wk-marque"]);

/** Images collées dans la fiche, rangées à part dans le .wkt (`images`). */
export type WktImages = Record<string, { mime?: string; data?: string }>;

const SAFE_IMAGE = /^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,[a-z0-9+/=\s]+$/i;
const SAFE_URL_REF = /^url\(#[\w-]+\)$/;

function cleanHref(value: string, images: WktImages): string | null {
    const v = value.trim();
    if (v.startsWith("#")) return v;
    if (v.startsWith("wkimg:")) {
        const img = images[v.slice(6)];
        if (!img?.data || !img.mime) return null;
        const uri = `data:${img.mime};base64,${img.data}`;
        return SAFE_IMAGE.test(uri) ? uri : null;
    }
    // Les SVG en image (dessins Workyt) sont rendus sans script par le navigateur.
    return SAFE_IMAGE.test(v) ? v : null;
}

/**
 * Renvoie une page SVG sûre, prête à être insérée dans le DOM, ou `null` si le
 * contenu n'est pas un SVG lisible.
 */
export function sanitizeWktSvg(source: string, images: WktImages, idPrefix: string): SVGSVGElement | null {
    const parsed = new DOMParser().parseFromString(source, "image/svg+xml");
    const root = parsed.documentElement;
    if (!root || root.nodeName !== "svg" || parsed.getElementsByTagName("parsererror").length > 0) {
        return null;
    }
    const prefix = (id: string) => `${idPrefix}-${id}`;
    const prefixRefs = (v: string) => v.replace(/url\(#([\w-]+)\)/g, (_, id) => `url(#${prefix(id)})`);

    const copy = (src: Element): Element | null => {
        if (!ELEMENTS.has(src.localName) || (src.namespaceURI && src.namespaceURI !== SVG_NS)) {
            return null;
        }
        const out = document.createElementNS(SVG_NS, src.localName);
        for (const attr of Array.from(src.attributes)) {
            const name = attr.name;
            let value = attr.value;
            if (DATA_ATTRIBUTES.has(name)) {
                out.setAttribute(name, value.slice(0, 200));
                continue;
            }
            if (!ATTRIBUTES.has(name)) continue;
            if (name === "href" || name === "xlink:href") {
                const href = cleanHref(value, images);
                if (!href) continue;
                out.setAttributeNS(XLINK_NS, "xlink:href", href.startsWith("#") ? `#${prefix(href.slice(1))}` : href);
                continue;
            }
            if (name === "id") {
                if (!/^[\w-]{1,80}$/.test(value)) continue;
                value = prefix(value);
            } else if (name === "class") {
                // Seulement nos repères : une classe du site ne doit pas déborder sur la fiche.
                value = value.split(/\s+/).filter((c) => /^wk-[a-z-]+$/.test(c)).join(" ");
                if (!value) continue;
            } else if (value.includes("url(")) {
                if (!SAFE_URL_REF.test(value.trim())) continue;
                value = prefixRefs(value);
            }
            if (/javascript:|expression\(/i.test(value)) continue;
            if (name === "xml:space") {
                out.setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", value === "preserve" ? "preserve" : "default");
                continue;
            }
            out.setAttribute(name, value);
        }
        for (const child of Array.from(src.childNodes)) {
            if (child.nodeType === Node.TEXT_NODE) {
                out.appendChild(document.createTextNode(child.textContent ?? ""));
            } else if (child.nodeType === Node.ELEMENT_NODE) {
                const c = copy(child as Element);
                if (c) out.appendChild(c);
            }
        }
        return out;
    };

    const svg = copy(root) as SVGSVGElement | null;
    if (!svg) return null;
    svg.removeAttribute("width");
    svg.removeAttribute("height");
    svg.setAttribute("class", "wk-page");
    return svg;
}
