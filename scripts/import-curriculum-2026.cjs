/*
 * Import des programmes 2026-2027 et rattachement des cours existants.
 *
 *   node scripts/import-curriculum-2026.cjs            → simulation, n'écrit rien
 *   node scripts/import-curriculum-2026.cjs --apply    → écrit en base
 *
 * Lit MONGODB_URI dans l'environnement. Faire une sauvegarde avant --apply.
 *
 * 1. Remplace les programmes dépassés (5e maths et français, 1re maths) :
 *    les anciens chapitres sont supprimés, les nouveaux insérés.
 * 2. Ajoute les programmes absents (6e, Seconde, 1re français) depuis
 *    src/data/curricula/2026-2027/*.json (format : src/data/curricula/schema.json).
 * 3. Rattache les cours et leurs quiz aux chapitres (linkedContent), ce qui
 *    fait avancer la progression des élèves quand ils réussissent ces quiz.
 */
const fs = require("fs");
const path = require("path");
const { MongoClient, ObjectId } = require("mongodb");

const APPLY = process.argv.includes("--apply");
const DIR = path.join(__dirname, "..", "src", "data", "curricula", "2026-2027");

/** Programmes remplacés : tous leurs anciens chapitres sont supprimés */
const VERSION = "2026-2027";
// Chaque remplacement n'a lieu que si les fichiers qui prennent le relais sont importés
const REPLACED_RULES = [
    { when: ["5eme-mathematiques.json"], q: { cycle: "cycle4", level: "5eme", subject: "mathematiques" } },
    { when: ["5eme-francais.json"], q: { cycle: "cycle4", level: "5eme", subject: "francais" } },
    { when: ["1ere-mathematiques.json"], q: { cycle: "lycee", level: "1ere", subject: "mathematiques" } },
    { when: ["terminale-mathematiques.json"], q: { cycle: "lycee", level: "terminale", subject: "mathematiques" } },
    // L'EMC du collège devient une matière à part
    { when: ["5eme-emc.json", "4eme-emc.json", "3eme-emc.json"], q: { cycle: "cycle4", subject: "histoire-geographie", theme: "Enseignement moral et civique" } },
];
// --only=terminale : n'importe que les fichiers qui commencent ainsi
const ONLY = (process.argv.find((a) => a.startsWith("--only=")) || "").slice(7);

/*
 * Cours rattachés à un chapitre : [niveau, matière, nom du chapitre (début), id du cours].
 * Les quiz des sections du cours sont rattachés au même chapitre.
 * Fait à la main d'après les titres (voir la page « Programme 2026-2027 Workyt »).
 */
const LINKS = [
    ["3eme", "francais", "Lecture de textes littéraires", "699db6e3eb1cad48fbcc499d"],
    ["3eme", "histoire-geographie", "Les deux guerres mondiales (1914", "699c5ecb21f7e8fe1bf66fae"],
    ["3eme", "histoire-geographie", "La France et l'Union", "6a047dda1abf70099a32e174"],
    ["3eme", "svt", "Système immunitaire", "6b0dc4a6c37c8496315b0721"],
    ["4eme", "anglais", "Les temps du passé", "699dbae5eb1cad48fbcc4dac"],
    ["4eme", "anglais", "Le présent et le futur", "699dbae5eb1cad48fbcc4dac"],
    ["4eme", "histoire-geographie", "L'urbanisation du monde", "69a352964361d2d0eea1ab34"],
    ["4eme", "mathematiques", "Puissances", "6a6f6b8729b0a2550b5b3418"],
    ["4eme", "mathematiques", "Théorème de Pythagore", "6a9c52f024fd2c97842c2ab1"],
    ...(JSON.parse(fs.existsSync(path.join(DIR, "links.json")) ? fs.readFileSync(path.join(DIR, "links.json"), "utf8") : "[]")),
];

/** Même règle que /api/curriculum/import */
function generateNodeId(cycle, subject, theme, chapter, level) {
    const n = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
    const c = cycle === "cycle3" ? "C3" : cycle === "cycle4" ? "C4" : cycle === "lycee" ? "LYC" : "SUP";
    return `${c}-${n(subject)}-${n(theme)}-${n(chapter)}-${n(level)}`;
}

function nodesFromSeed(seed) {
    const out = [];
    let order = 0;
    for (const theme of seed.themes) {
        for (const ch of theme.chapters) {
            order++;
            out.push({
                nodeId: generateNodeId(seed.cycle, seed.subject, theme.name, ch.name, seed.level),
                version: seed.version,
                cycle: seed.cycle,
                level: seed.level,
                ...(seed.track ? { track: seed.track } : {}),
                subject: seed.subject,
                theme: theme.name,
                chapter: ch.name,
                ...(ch.subChapter ? { subChapter: ch.subChapter } : {}),
                skills: ch.skills.map((s) => ({ skillId: s.id, description: s.description, difficulty: s.difficulty || 2, keywords: s.keywords || [] })),
                estimatedHours: ch.estimatedHours || 0,
                order: ch.order ? (theme.order || 0) * 100 + ch.order : order,
                prerequisites: [],
                examFrequency: ch.examFrequency || 0,
                linkedContent: { fiches: [], courses: [], quizzes: [] },
                coverage: 0,
                sourceReference: seed.sourceReference,
                createdAt: new Date(),
                updatedAt: new Date(),
            });
        }
    }
    return out;
}

(async () => {
    const files = fs.readdirSync(DIR).filter((f) => f.endsWith(".json") && f !== "links.json" && (!ONLY || f.startsWith(ONLY)));
    const REPLACED = REPLACED_RULES.filter((r) => r.when.every((f) => files.includes(f))).map((r) => ({ ...r.q, version: { $ne: VERSION } }));
    // MongoDB refuse $or / $nor vides
    const OR = REPLACED.length ? REPLACED : [{ _id: null }];
    const seeds = files.map((f) => ({ f, seed: JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")) }));
    const allSeedNodes = seeds.flatMap(({ seed }) => nodesFromSeed(seed));

    const client = await MongoClient.connect(process.env.MONGODB_URI);
    const db = client.db();
    const nodesCol = db.collection("curriculumnodes");

    // Relançable : les chapitres déjà importés en 2026-2027 sont sautés
    const already = new Set(await nodesCol.distinct("nodeId", { version: VERSION }));
    const newNodes = allSeedNodes.filter((n) => !already.has(n.nodeId));
    console.log(`Déjà importés (sautés) : ${allSeedNodes.length - newNodes.length}`);

    // Contrôles avant toute écriture
    const ids = new Map();
    for (const n of newNodes) for (const s of n.skills) {
        if (ids.has(s.skillId)) throw new Error(`Compétence en double : ${s.skillId} (${ids.get(s.skillId)} / ${n.nodeId})`);
        ids.set(s.skillId, n.nodeId);
    }
    const nodeIds = new Set();
    for (const n of newNodes) {
        if (nodeIds.has(n.nodeId)) throw new Error(`Chapitre en double : ${n.nodeId}`);
        nodeIds.add(n.nodeId);
    }

    // Collisions avec des compétences existantes hors programmes remplacés
    const kept = await nodesCol.find({ $nor: OR }).project({ "skills.skillId": 1, nodeId: 1, level: 1, subject: 1, chapter: 1 }).toArray();
    const keptSkills = new Set(kept.flatMap((n) => n.skills.map((s) => s.skillId)));
    const clash = [...ids.keys()].filter((k) => keptSkills.has(k));
    if (clash.length) throw new Error(`Identifiants déjà utilisés en base : ${clash.slice(0, 10).join(", ")}`);
    const clashNodes = kept.filter((n) => nodeIds.has(n.nodeId));
    if (clashNodes.length) throw new Error(`nodeId déjà en base : ${clashNodes.map((n) => n.nodeId).join(", ")}`);

    const toDelete = await nodesCol.countDocuments({ $or: OR });
    console.log(`Fichiers : ${files.join(", ")}`);
    console.log(`Chapitres à supprimer (programmes remplacés) : ${toDelete}`);
    console.log(`Chapitres à insérer : ${newNodes.length}, compétences : ${ids.size}`);

    if (APPLY) {
        const del = await nodesCol.deleteMany({ $or: OR });
        const ins = newNodes.length ? await nodesCol.insertMany(newNodes) : { insertedCount: 0 };
        console.log(`Supprimés : ${del.deletedCount}, insérés : ${ins.insertedCount}`);
    }

    // Rattachements
    const sections = await db.collection("sections").find({}).project({ courseId: 1 }).toArray();
    const quizzes = await db.collection("quizzes").find({}).project({ sectionId: 1, title: 1 }).toArray();
    // En simulation, on rattache sur l'état qu'aurait la base après l'import
    const allFull = APPLY
        ? await nodesCol.find({}).project({ level: 1, subject: 1, chapter: 1, nodeId: 1 }).toArray()
        : [...kept, ...newNodes];
    let linked = 0;
    for (const [level, subject, chapterStart, courseId] of LINKS) {
        const node = allFull.find((n) => n.level === level && n.subject === subject && n.chapter.startsWith(chapterStart));
        if (!node) { console.log(`  ⚠ chapitre introuvable : ${level} ${subject} « ${chapterStart} »`); continue; }
        const secIds = sections.filter((s) => String(s.courseId) === courseId).map((s) => String(s._id));
        const qIds = quizzes.filter((q) => q.sectionId && secIds.includes(String(q.sectionId))).map((q) => q._id);
        console.log(`  ${node.nodeId} ← cours ${courseId} + ${qIds.length} quiz`);
        linked++;
        if (APPLY) {
            await nodesCol.updateOne(
                { nodeId: node.nodeId },
                { $addToSet: { "linkedContent.courses": new ObjectId(courseId), "linkedContent.quizzes": { $each: qIds } }, $set: { updatedAt: new Date() } }
            );
        }
    }
    console.log(`Rattachements : ${linked}/${LINKS.length}`);

    // Compétences remplacées encore citées ailleurs : un quiz de 5e et une progression d'élève
    const REMAP = { "C4-MATH-NC-NR-01": { skillId: "C4-5E-MATH-NC-02-05", level: "5eme", subject: "mathematiques", chapter: "Nombres relatifs" } };
    for (const [oldId, to] of Object.entries(REMAP)) {
        const target = allFull.find((n) => n.level === to.level && n.subject === to.subject && n.chapter === to.chapter);
        const quizN = await db.collection("quizzes").countDocuments({ competencies: oldId, sectionId: { $exists: true } });
        console.log(`  ${oldId} → ${to.skillId} (${quizN} quiz, nœud ${target ? target.nodeId : "introuvable"})`);
        if (APPLY && target) {
            await db.collection("quizzes").updateMany({ _id: new ObjectId("69cf7786a68ec28da854ead9"), competencies: oldId }, { $set: { "competencies.$": to.skillId } });
            await db.collection("competencyprogresses").updateMany(
                { skillId: oldId, curriculumNodeId: { $nin: kept.map((k) => k._id) } },
                { $set: { skillId: to.skillId, curriculumNodeId: target._id } }
            );
        }
    }
    if (!APPLY) console.log("Simulation : rien n'a été écrit. Relancer avec --apply.");
    await client.close();
})().catch((e) => {
    console.error("ERREUR", e.message);
    process.exit(1);
});
