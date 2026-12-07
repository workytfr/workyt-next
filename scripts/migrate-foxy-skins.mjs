/**
 * Remplace les images de profil Foxy par les tenues d'avatar équivalentes.
 *
 *   node --env-file=.env scripts/migrate-foxy-skins.mjs           # simulation (lecture seule)
 *   node --env-file=.env scripts/migrate-foxy-skins.mjs --apply   # écrit en base
 *
 * 1. Chaque image Foxy possédée (OwnedCosmetic profile_image) devient la tenue
 *    (avatar_accessory) équivalente, puis l'image est retirée de l'inventaire.
 * 2. Les profils avec une image Foxy (achat ancien sans inventaire compris)
 *    reçoivent la tenue ; si l'image était équipée, la tenue l'est à sa place.
 *    L'image est retirée du profil : c'est l'avatar Workyt qui s'affiche.
 * 3. Les coffres qui donnaient une image Foxy donnent désormais la tenue.
 *
 * L'historique des coffres (ChestReward) n'est pas touché : l'affichage le
 * traduit déjà (lib/foxySkins, upgradeCosmetic).
 *
 * Garder ce tableau aligné avec src/lib/foxySkins.ts.
 */
import mongoose from 'mongoose';

const FOXY_TO_SKIN = {
  'FoxyFrenchies.webp': 'skin-tricolore',
  'FoxyMecha.webp': 'skin-mecha',
  'FoxySably.webp': 'skin-sable',
  'FoxyWaterMelon.webp': 'skin-pasteque',
  'FoxyHallo.webp': 'skin-citrouille',
  'FoxyTerreur.webp': 'skin-citrouille',
  'FoxyPink.webp': 'skin-pink',
  'FoxyWaMe.webp': 'skin-wame',
  'FoxyYumego.webp': 'skin-sakura',
  'FoxyLmdpc.webp': 'skin-gamer',
  'FoxyStagey.webp': 'skin-costume',
};
const FOXY_FILES = Object.keys(FOXY_TO_SKIN);

const APPLY = process.argv.includes('--apply');
const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('MONGODB_URI manquant (lancer avec --env-file=.env)');
  process.exit(1);
}

await mongoose.connect(uri);
const db = mongoose.connection.db;
const owned = db.collection('ownedcosmetics');
const customs = db.collection('profilecustomizations');
const chests = db.collection('chests');

console.log(APPLY ? '>>> MODE ÉCRITURE' : '>>> Simulation (ajouter --apply pour écrire)');

/** Donne la tenue si l'élève ne l'a pas déjà. Renvoie true si elle est nouvelle. */
async function grantSkin(user, skin, source, acquiredAt) {
  const exists = await owned.findOne({ user, cosmeticType: 'avatar_accessory', cosmeticId: skin });
  if (exists) return false;
  if (APPLY) {
    await owned.updateOne(
      { user, cosmeticType: 'avatar_accessory', cosmeticId: skin },
      { $setOnInsert: { user, cosmeticType: 'avatar_accessory', cosmeticId: skin, source, acquiredAt: acquiredAt ?? new Date() } },
      { upsert: true },
    );
  }
  return true;
}

// ── 1. Inventaire ──
const ownedImages = await owned.find({ cosmeticType: 'profile_image', cosmeticId: { $in: FOXY_FILES } }).toArray();
let granted = 0;
for (const doc of ownedImages) {
  if (await grantSkin(doc.user, FOXY_TO_SKIN[doc.cosmeticId], doc.source ?? 'purchase', doc.acquiredAt)) granted++;
}
if (APPLY && ownedImages.length) {
  await owned.deleteMany({ _id: { $in: ownedImages.map((d) => d._id) } });
}
const unknown = await owned.countDocuments({ cosmeticType: 'profile_image', cosmeticId: { $nin: FOXY_FILES } });
console.log(`Inventaire : ${ownedImages.length} images Foxy → ${granted} tenues nouvelles (les autres étaient déjà possédées)`);
if (unknown) console.log(`  ⚠ ${unknown} images de profil hors liste, laissées telles quelles`);

// ── 2. Profils ──
const profiles = await customs.find({ 'profileImage.filename': { $in: FOXY_FILES } }).toArray();
let equippedCount = 0;
let grantedFromProfile = 0;
for (const c of profiles) {
  const skin = FOXY_TO_SKIN[c.profileImage.filename];
  if (await grantSkin(c.user, skin, 'gift')) grantedFromProfile++;
  const set = { 'profileImage.filename': '', 'profileImage.isActive': false };
  if (c.profileImage.isActive) {
    set['avatarLook.skin'] = skin;
    equippedCount++;
  }
  if (APPLY) await customs.updateOne({ _id: c._id }, { $set: set });
}
console.log(`Profils : ${profiles.length} avec une image Foxy, ${equippedCount} équipées → tenue équipée, ${grantedFromProfile} tenues données en plus`);

// ── 3. Coffres ──
const chestDocs = await chests.find({ 'possibleRewards.cosmeticType': 'profile_image' }).toArray();
let chestRewards = 0;
for (const chest of chestDocs) {
  const rewards = chest.possibleRewards.map((r) => {
    const skin = r.cosmeticType === 'profile_image' && FOXY_TO_SKIN[r.cosmeticId];
    if (!skin) return r;
    chestRewards++;
    return { ...r, cosmeticType: 'avatar_accessory', cosmeticId: skin };
  });
  if (APPLY) await chests.updateOne({ _id: chest._id }, { $set: { possibleRewards: rewards } });
}
console.log(`Coffres : ${chestDocs.length} coffres, ${chestRewards} récompenses image → tenue`);

await mongoose.disconnect();
console.log(APPLY ? 'Terminé.' : 'Simulation terminée, rien n\'a été écrit.');
