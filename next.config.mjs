import path from "node:path";

// Origine de l'instance Umami, autorisée dans le CSP.
// Doit désigner la même instance que NEXT_PUBLIC_UMAMI_URL lu par le layout :
// sans cette entrée, le navigateur bloque le script et aucune visite n'est
// comptée. Variable absente = aucune origine ajoutée (et aucun script chargé).
const umamiOrigin = process.env.NEXT_PUBLIC_UMAMI_URL
    ? new URL(process.env.NEXT_PUBLIC_UMAMI_URL).origin
    : "";

/** @type {import('next').NextConfig} */
const nextConfig = {
    poweredByHeader: false,
    // Build standalone : c'est le format attendu par l'hébergeur (build + start
    // standard, haute dispo). Socket.IO vit dans le microservice séparé
    // `socket-server.mjs` (plus de serveur custom, incompatible standalone).
    output: "standalone",
    // Ancrer la racine du tracing au repo : sinon Next remonte chercher un
    // package.json parent (ex. dans le home) et imbrique le standalone dans
    // Desktop/workyt-next/… au lieu de produire .next/standalone/server.js.
    outputFileTracingRoot: import.meta.dirname,
    images: {
        formats: ["image/avif", "image/webp"],
        // Par défaut, le S3 de Youss redimensionne les images au lieu du serveur Next
        // (l'optimiseur intégré est alors coupé). Les images affichées avec <Image> ne
        // sont plus dans public/ : elles ne vivent que sur le S3 (voir
        // docs/stockage-public-s3.md). IMAGE_LOADER=next revient à l'optimiseur de Next,
        // mais ces images-là casseraient. Nouvelle image : scripts/upload-public-to-s3.mjs.
        ...(process.env.IMAGE_LOADER !== "next"
            ? { loader: "custom", loaderFile: "./src/lib/imageLoader.ts" }
            : {}),
        remotePatterns: [
            {
                protocol: "https",
                hostname: "s3.youss.dev",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "8002d4938b63d45290e9963164b4e90f.r2.cloudflarestorage.com",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "workyt.8002d4938b63d45290e9963164b4e90f.r2.cloudflarestorage.com",
                pathname: "/**",
            },
            {
                protocol: "https",
                hostname: "utfs.io",
                pathname: "/**",
            },
        ],
    },
    async redirects() {
        return [
            {
                source: "/:path*",
                has: [{ type: "host", value: "www.workyt.fr" }],
                destination: "https://workyt.fr/:path*",
                permanent: true,
            },
            // Anciennes adresses du lecteur de cours (?section=…&lesson=…) : chaque
            // leçon, chaque page d'exercices ou de quiz a désormais sa propre URL.
            // La page cible redirige ensuite vers son id-slug canonique (sans query).
            {
                source: "/cours/:coursId",
                has: [{ type: "query", key: "lesson", value: "(?<lesson>[a-f0-9]{24})" }],
                destination: "/cours/:coursId/:lesson",
                permanent: true,
            },
            {
                source: "/cours/:coursId",
                has: [
                    { type: "query", key: "view", value: "exercises" },
                    { type: "query", key: "section", value: "(?<section>[a-f0-9]{24})" },
                ],
                destination: "/cours/:coursId/exercices/:section",
                permanent: true,
            },
            {
                source: "/cours/:coursId",
                has: [
                    { type: "query", key: "view", value: "quizzes" },
                    { type: "query", key: "section", value: "(?<section>[a-f0-9]{24})" },
                ],
                destination: "/cours/:coursId/quiz/:section",
                permanent: true,
            },
        ];
    },
    // Exclure pdf-parse du bundling serveur (nécessite le worker pdf.js en natif)
    // + @uploadthing/mime-types pour éviter les erreurs de build sur ses fichiers .md
    // + @napi-rs/canvas (module natif) : rendu de la 1re page des fiches PDF pour les images de partage
    serverExternalPackages: ["pdf-parse", "@uploadthing/mime-types", "@napi-rs/canvas"],
    // Transpile @uploadthing — Turbopack (Next 16) bute sinon sur les .d.cts qui
    // contiennent du ESM alors que leur extension annonce CommonJS.
    // Note : @uploadthing/mime-types reste en serverExternalPackages (plus haut),
    // ne pas le remettre ici (conflit au build webpack).
    transpilePackages: [
        "@uploadthing/react",
        "@uploadthing/shared",
        "uploadthing",
    ],
    // Le site compile avec Turbopack. Ce réglage ne sert que si l'on repasse en
    // webpack (`next dev --webpack`) : pdf.js (pdfjs-dist 5) arrive déjà
    // empaqueté par webpack et ses variables internes entrent en conflit avec
    // les nôtres en dev (voir le loader).
    webpack: (config) => {
        config.module.rules.push({
            test: /pdfjs-dist[\\/]build[\\/]pdf\.mjs$/,
            loader: path.join(import.meta.dirname, "webpack/pdfjs-rename-loader.cjs"),
        });
        return config;
    },
    // Turbopack : ignorer les README.md et fichiers markdown embarqués dans certains
    // packages (@uploadthing/mime-types, @uploadthing/react) — ils n'ont pas à être
    // bundlés côté client.
    turbopack: {
        rules: {
            "*.md": {
                loaders: [{ loader: "raw-loader" }],
                as: "*.js",
            },
        },
    },
    experimental: {
        // Par défaut, Next charge au démarrage le code de TOUTES les routes
        // (200+ routes API, tableau de bord, pdf.js, googleapis…) avant de servir.
        // Désactivé : chaque route est chargée à sa première visite. Démarrage plus
        // rapide et mémoire au repos bien plus basse ; les routes jamais visitées
        // sur une instance (la plupart des routes admin) ne coûtent plus rien.
        preloadEntriesOnStart: false,
        // (`optimizeCss` retiré : il ne s'applique qu'au routeur `pages/`, sans
        // effet sur ce site en App Router.)
    },
    // Headers de sécurité
    async headers() {
        return [
            {
                source: "/(.*)",
                headers: [
                    {
                        key: "Strict-Transport-Security",
                        value: "max-age=63072000; includeSubDomains; preload",
                    },
                    {
                        key: "X-Content-Type-Options",
                        value: "nosniff",
                    },
                    {
                        key: "X-Frame-Options",
                        value: "SAMEORIGIN",
                    },
                    {
                        key: "Referrer-Policy",
                        value: "strict-origin-when-cross-origin",
                    },
                    {
                        key: "Content-Security-Policy",
                        value: `default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' ${umamiOrigin} https://www.googletagmanager.com https://www.google-analytics.com https://chimpstatic.com https://*.list-manage.com https://pagead2.googlesyndication.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https: http:; connect-src 'self' blob: https: wss:; frame-src 'self' blob: https://www.google.com https://td.doubleclick.net https://www.youtube-nocookie.com; media-src 'self' https:; object-src 'none'; worker-src 'self' blob:; base-uri 'self'; form-action 'self'; frame-ancestors 'self';`,
                    },
                    {
                        key: "Permissions-Policy",
                        value: "camera=(), microphone=(), geolocation=()",
                    },
                ],
            },
            {
                source: "/robots.txt",
                headers: [
                    {
                        key: "Content-Type",
                        value: "text/plain",
                    },
                ],
            },
        ];
    },
};

export default nextConfig;
