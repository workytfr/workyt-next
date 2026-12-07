"use client";

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Palette, Crown, Coins, Award, Star, X, LogIn } from 'lucide-react';
import { useSession, signIn } from 'next-auth/react';
import { toast } from 'sonner';
import { ShopButton, RarityChip, Gem, type ShopButtonProps, type ShopRarity } from '@/components/ui/ShopParts';
import ProfileAvatar from '@/components/ui/profile';
import CustomPhotoCard from '@/components/ui/CustomPhotoCard';
import AvatarAccessoryShop from '@/components/ui/AvatarAccessoryShop';
import { getAccessory, type AvatarLook } from '@/lib/avatarLook';
import AnimatedFrame from '@/components/ui/frames/AnimatedFrame';
import { ANIMATED_FRAMES, borderIdFromFilename } from '@/lib/profileFrames';
import { GEM_CONFIG } from '@/lib/gemConfig';
import { usernameStyle } from '@/lib/usernameStyle';

/** Prix : une seule source, la même que le serveur (lib/gemConfig). */
const P = GEM_CONFIG.PRICES;

type NameStyle = { type: string; label: string; price: number; rarity: ShopRarity; animated?: boolean };

/** Styles de pseudo, du moins cher au plus cher. */
const USERNAME_STYLES: NameStyle[] = [
  { type: 'solid', label: 'Simple', price: P.usernameColor.solid, rarity: 'common' },
  { type: 'gradient', label: 'Dégradé', price: P.usernameColor.gradient, rarity: 'common' },
  { type: 'custom', label: 'Ta couleur', price: P.usernameColor.custom, rarity: 'rare' },
  { type: 'rainbow', label: 'Arc-en-ciel', price: P.usernameColor.rainbow, rarity: 'rare', animated: true },
  { type: 'neon', label: 'Néon', price: P.usernameColor.neon, rarity: 'rare', animated: true },
  { type: 'automne', label: 'Automne', price: P.usernameColor.automne, rarity: 'rare', animated: true },
  { type: 'typewriter', label: 'Machine à écrire', price: P.usernameColor.typewriter, rarity: 'epic', animated: true },
  { type: 'galaxy', label: 'Galaxie', price: P.usernameColor.galaxy, rarity: 'epic', animated: true },
  { type: 'fire', label: 'Feu', price: P.usernameColor.fire, rarity: 'epic', animated: true },
  { type: 'ice', label: 'Glace', price: P.usernameColor.ice, rarity: 'epic', animated: true },
  { type: 'lightning', label: 'Éclair', price: P.usernameColor.lightning, rarity: 'epic', animated: true },
  { type: 'cosmic', label: 'Cosmique', price: P.usernameColor.cosmic, rarity: 'epic', animated: true },
  { type: 'glitch', label: 'Glitch', price: P.usernameColor.glitch, rarity: 'epic', animated: true },
  { type: 'stardust', label: 'Poussière d\'étoiles', price: P.usernameColor.stardust, rarity: 'epic', animated: true },
  { type: 'diamond', label: 'Diamant', price: P.usernameColor.diamond, rarity: 'legendary', animated: true },
  { type: 'legendary', label: 'Légendaire', price: P.usernameColor.legendary, rarity: 'legendary', animated: true },
  { type: 'nitro', label: 'Nitro', price: P.usernameColor.nitro, rarity: 'legendary', animated: true },
];

/** Aperçu boutique : même rendu que sur le site (lib/usernameStyle + app/username-effects.css). */
const PREVIEW_VALUE: Record<string, string> = { solid: '#3B82F6', gradient: '#3B82F6' };
function namePreview(type: string, customColor: string, name: string) {
  const value = type === 'custom' ? customColor : PREVIEW_VALUE[type];
  return usernameStyle({ type, value, isActive: true }, name);
}

/** Contours en image (les contours dessinés sont dans lib/profileFrames). */
const SIMPLE_BORDERS: { id: string; label: string; price: number; rarity: ShopRarity; file?: string; iconColor?: string }[] = [
  { id: 'silver', label: 'Argenté', price: P.profileBorder.silver, rarity: 'common', iconColor: 'text-gray-400' },
  { id: 'gold', label: 'Doré', price: P.profileBorder.gold, rarity: 'common', iconColor: 'text-yellow-500' },
  { id: 'halloween_pumpkins_apng', label: 'Citrouilles', price: P.profileBorder.halloween_pumpkins_apng, rarity: 'rare', file: 'halloween_pumpkins_apng.png' },
  { id: 'fumee', label: 'Fumée', price: P.profileBorder.fumee, rarity: 'rare', file: 'fumee.png' },
  { id: 'eclair_green', label: 'Éclair vert', price: P.profileBorder.eclair_green, rarity: 'epic', file: 'eclair_green.apng' },
  { id: 'poison_orange', label: 'Poison orange', price: P.profileBorder.poison_orange, rarity: 'epic', file: 'poison_orange.png' },
];

interface GemData {
  balance: number;
  totalEarned: number;
  totalSpent: number;
}

interface CustomizationData {
  usernameColor: {
    type: 'solid' | 'gradient' | 'rainbow' | 'neon' | 'automne' | 'galaxy' | 'fire' | 'ice' | 'lightning' | 'cosmic' | 'diamond' | 'legendary' | 'glitch' | 'stardust' | 'nitro' | 'typewriter' | 'custom';
    value: string;
    isActive: boolean;
  };
  profileImage: {
    filename: string;
    isActive: boolean;
  };
  profileBorder: {
    filename: string;
    isActive: boolean;
  };
  customPhoto?: {
    url: string;
    isActive: boolean;
  };
  avatarLook?: AvatarLook;
}

// Type alias pour la compatibilité
type ProfileCustomization = CustomizationData;

interface UserData {
  id: string;
  username: string;
  points: number;
}

interface OwnedItem {
  cosmeticType: string;
  cosmeticId: string;
  source: string;
  acquiredAt: string;
}

const GemManager: React.FC = () => {
  const { data: session, status } = useSession();
  const [gemData, setGemData] = useState<GemData | null>(null);
  const [customization, setCustomization] = useState<CustomizationData | null>(null);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);
  const [converting, setConverting] = useState(false);
  const [purchasing, setPurchasing] = useState(false);
  const [pointsToConvert, setPointsToConvert] = useState(100);
  const [customColor, setCustomColor] = useState('#FF6B6B');
  const [showHistory, setShowHistory] = useState(false);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [ownedItems, setOwnedItems] = useState<OwnedItem[]>([]);
  const [equipped, setEquipped] = useState<{
    profileImage: string | null;
    profileBorder: string | null;
    usernameColor: { type: string; value: string } | null;
    avatarLook: AvatarLook;
  }>({ profileImage: null, profileBorder: null, usernameColor: null, avatarLook: {} });

  // Badge selection state
  const [earnedBadges, setEarnedBadges] = useState<{ slug: string; name: string; icon: string; rarity: string }[]>([]);
  const [selectedBadge, setSelectedBadge] = useState<string | null>(null);
  const [selectingBadge, setSelectingBadge] = useState(false);
  const [badgeFeatureUnlocked, setBadgeFeatureUnlocked] = useState(false);

  const isOwned = (cosmeticType: string, cosmeticId: string) =>
    ownedItems.some((item) => item.cosmeticType === cosmeticType && item.cosmeticId === cosmeticId);

  const isEquipped = (cosmeticType: string, cosmeticId: string) => {
    if (cosmeticType === 'profile_image') return equipped.profileImage === cosmeticId;
    if (cosmeticType === 'profile_border') return borderIdFromFilename(equipped.profileBorder) === cosmeticId;
    if (cosmeticType === 'username_color') return equipped.usernameColor?.type === cosmeticId;
    if (cosmeticType === 'avatar_accessory') {
      const accessory = getAccessory(cosmeticId);
      return !!accessory && equipped.avatarLook?.[accessory.slot] === cosmeticId;
    }
    return false;
  };

  const loadInventory = async () => {
    try {
      const res = await fetch('/api/inventory');
      const data = await res.json();
      if (data.success) {
        setOwnedItems(data.inventory);
        setEquipped({ ...data.equipped, avatarLook: data.equipped.avatarLook || {} });
      }
    } catch (e) {
      console.error('Erreur inventaire:', e);
    }
  };

  const equipItem = async (cosmeticType: string, cosmeticId: string) => {
    try {
      setPurchasing(true);
      const isCurrentlyEquipped = isEquipped(cosmeticType, cosmeticId);
      const res = await fetch('/api/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cosmeticType,
          cosmeticId,
          action: isCurrentlyEquipped ? 'unequip' : 'equip',
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(isCurrentlyEquipped ? 'Retiré de ton profil' : 'Équipé sur ton profil');
        await loadInventory();
        await loadGemData();
      } else {
        toast.error(data.error);
      }
    } catch (e) {
      toast.error('Erreur lors de l\'équipement');
    } finally {
      setPurchasing(false);
    }
  };

  // Charger les badges de l'utilisateur
  const loadBadges = async () => {
    if (!session?.user?.id) return;
    try {
      const [badgeRes, statusRes] = await Promise.all([
        fetch(`/api/badges?userId=${session.user.id}`),
        fetch('/api/badges/select'),
      ]);
      const badgeData = await badgeRes.json();
      const statusData = await statusRes.json();

      setEarnedBadges((badgeData.userBadges || []).map((b: any) => ({
        slug: b.slug,
        name: b.name,
        icon: b.icon,
        rarity: b.rarity,
      })));
      setSelectedBadge(badgeData.selectedBadge || null);
      setBadgeFeatureUnlocked(statusData.unlocked || false);
    } catch (e) {
      console.error('Erreur chargement badges:', e);
    }
  };

  const handleSelectBadge = async (badgeSlug: string | null) => {
    if (selectingBadge) return;
    setSelectingBadge(true);
        try {
      const res = await fetch('/api/badges/select', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ badgeSlug }),
      });
      const data = await res.json();
      if (res.ok) {
        setSelectedBadge(badgeSlug);
        setBadgeFeatureUnlocked(true);
        toast.success(badgeSlug ? `Badge "${earnedBadges.find(b => b.slug === badgeSlug)?.name}" affiché sur ton profil` : 'Badge retiré du profil');
        if (data.newBalance !== undefined && gemData) {
          setGemData({ ...gemData, balance: data.newBalance });
        }
      } else {
        toast.error(data.error);
      }
    } catch (e) {
      toast.error('Erreur lors du changement de badge');
    } finally {
      setSelectingBadge(false);
    }
  };

  // Charger les données au montage
  useEffect(() => {
    if (session?.user) {
      loadGemData();
      loadInventory();
      loadBadges();
    }
  }, [session]);

  const loadGemData = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/gems/balance');
      const data = await response.json();
      
      if (data.success) {
        setGemData(data.data.gems);
        setCustomization(data.data.customization);
        setUserData(data.data.user);
      }
    } catch (error) {
      console.error('Erreur lors du chargement:', error);
      toast.error('Erreur lors du chargement des données');
    } finally {
      setLoading(false);
    }
  };

  const convertPointsToGems = async () => {
    if (pointsToConvert < 100) {
      toast.error('Minimum 100 points requis');
      return;
    }

    try {
      setConverting(true);
            
      const response = await fetch('/api/gems/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ points: pointsToConvert })
      });

      const data = await response.json();
      
      if (data.success) {
        toast.success(`+${data.data.gemsEarned} gemme${data.data.gemsEarned > 1 ? 's' : ''} (${pointsToConvert} points convertis)`);
        setPointsToConvert(100);
        loadGemData(); // Recharger les données
      } else {
        toast.error(data.message || 'Erreur lors de la conversion');
      }
    } catch (error) {
      console.error('Erreur lors de la conversion:', error);
      toast.error('Erreur lors de la conversion');
    } finally {
      setConverting(false);
    }
  };

  const purchaseCustomization = async (itemType: string, itemValue: string) => {
    // Mapper les types pour vérifier l'inventaire
    const typeMap: Record<string, string> = {
      usernameColor: 'username_color',
      profileImage: 'profile_image',
      profileBorder: 'profile_border',
      avatarAccessory: 'avatar_accessory',
    };
    const cosmeticType = typeMap[itemType];

    // Si déjà possédé, équiper directement au lieu d'acheter
    if (cosmeticType && isOwned(cosmeticType, itemValue)) {
      await equipItem(cosmeticType, itemValue);
      return;
    }

    try {
      setPurchasing(true);
      
      let purchaseData = { itemType, itemValue };
      if (itemType === 'usernameColor' && itemValue === 'custom') {
        purchaseData = { itemType, itemValue: customColor };
      }

      const response = await fetch('/api/gems/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(purchaseData)
      });

      const data = await response.json();

      if (data.success) {
        const itemLabel = itemType === 'avatarAccessory' ? getAccessory(itemValue)?.label : null;
        toast.success(itemLabel ? `${itemLabel} : acheté et équipé` : 'Acheté et équipé sur ton profil');
        loadGemData();
        loadInventory();
      } else if (data.alreadyOwned) {
        toast.error('Vous possédez déjà cet article.');
      } else {
        toast.error(data.message || data.error || 'Erreur lors de l\'achat');
      }
    } catch (error) {
      console.error('Erreur lors de l\'achat:', error);
      toast.error('Erreur lors de l\'achat');
    } finally {
      setPurchasing(false);
    }
  };

  const loadTransactionHistory = async () => {
    try {
      setHistoryLoading(true);
      const response = await fetch('/api/gems/history?limit=50');
      const data = await response.json();
      
      if (data.success) {
        setTransactions(data.data.transactions);
      }
    } catch (error) {
      console.error('Erreur lors du chargement de l\'historique:', error);
    } finally {
      setHistoryLoading(false);
    }
  };

  const toggleHistory = () => {
    if (!showHistory) {
      loadTransactionHistory();
    }
    setShowHistory(!showHistory);
  };

  // Helper pour le texte et style des boutons d'achat/équipement
  const getItemButtonProps = (itemType: string, itemValue: string, price: number) => {
    const typeMap: Record<string, string> = {
      usernameColor: 'username_color',
      profileImage: 'profile_image',
      profileBorder: 'profile_border',
      avatarAccessory: 'avatar_accessory',
    };
    const cosmeticType = typeMap[itemType];
    const owned = cosmeticType ? isOwned(cosmeticType, itemValue) : false;
    const equippedNow = cosmeticType ? isEquipped(cosmeticType, itemValue) : false;

    const balance = gemData?.balance || 0;
    const props: ShopButtonProps = {
      state: equippedNow ? 'equipped' : owned ? 'owned' : balance < price ? 'short' : 'buy',
      price,
      missing: Math.max(0, price - balance),
      busy: purchasing,
    };
    return props;
  };

  const formatTransactionType = (type: string) => {
    const types = {
      'conversion': 'Conversion points → gemmes',
      'purchase': 'Achat personnalisation',
      'refund': 'Remboursement',
      'bonus': 'Bonus',
      'partner_offer': 'Offre partenaire',
      'reward': 'Récompense',
      'admin_grant': 'Attribution admin',
      'admin_deduct': 'Déduction admin'
    };
    return types[type as keyof typeof types] || type;
  };

  const formatTransactionStatus = (status: string) => {
    const statuses = {
      'pending': { label: 'En attente', color: 'bg-yellow-100 text-yellow-800' },
      'completed': { label: 'Terminé', color: 'bg-green-100 text-green-800' },
      'failed': { label: 'Échoué', color: 'bg-red-100 text-red-800' },
      'cancelled': { label: 'Annulé', color: 'bg-[var(--wk-paper-2)] text-[rgba(26,21,18,0.62)]' }
    };
    return statuses[status as keyof typeof statuses] || { label: status, color: 'bg-[var(--wk-paper-2)] text-[rgba(26,21,18,0.62)]' };
  };

  if (status === 'loading' || (session?.user && loading)) {
    return (
      <div className="flex min-h-[400px] items-center justify-center" role="status" aria-label="Chargement">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-[rgba(26,21,18,0.12)] border-t-[var(--wk-accent)]" />
      </div>
    );
  }

  if (!session?.user) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center rounded-3xl border border-[rgba(26,21,18,0.08)] bg-white p-8 text-center">
        <Gem size={40} />
        <h2 className="font-serif-display mt-4 text-2xl leading-tight">Connecte-toi pour ouvrir la boutique</h2>
        <p className="mt-2 text-sm text-[rgba(26,21,18,0.62)]">
          Tes gemmes, ton inventaire et tes personnalisations t&apos;attendent.
        </p>
        <button type="button" onClick={() => signIn()} className="wk-btn-orange mt-6 !py-3 text-sm">
          <LogIn className="h-4 w-4" />
          Se connecter
        </button>
      </div>
    );
  }

  const balance = gemData?.balance || 0;
  const points = userData?.points || 0;
  // Le curseur va de 100 au plus gros multiple de 100 disponible (10 000 max par conversion)
  const maxConvert = Math.min(Math.floor(points / 100) * 100, 10000);
  const canConvert = maxConvert >= 100;
  const gemsFromPoints = Math.floor(pointsToConvert / 100);

  return (
    <div className="space-y-8">
      {/* Solde + conversion, à côté de l'aperçu du profil */}
      <section className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <div className="rounded-3xl border border-[rgba(26,21,18,0.08)] bg-white p-5 sm:p-6 md:p-7">
          <p className="font-mono-ui text-[11px] uppercase tracking-[0.18em] text-[rgba(26,21,18,0.5)]">Ton solde</p>
          <div className="mt-2 flex items-end gap-3">
            <Gem size={40} />
            <span className="font-serif-display text-6xl leading-[0.85] tabular-nums">{balance}</span>
            <span className="pb-1 text-[rgba(26,21,18,0.62)]">gemme{balance > 1 ? 's' : ''}</span>
          </div>
          <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-[rgba(26,21,18,0.62)]">
            <div className="flex gap-1.5"><dt>Gagnées</dt><dd className="font-semibold tabular-nums text-[var(--wk-ink)]">{gemData?.totalEarned || 0}</dd></div>
            <div className="flex gap-1.5"><dt>Dépensées</dt><dd className="font-semibold tabular-nums text-[var(--wk-ink)]">{gemData?.totalSpent || 0}</dd></div>
            <div className="flex gap-1.5"><dt>Points</dt><dd className="font-semibold tabular-nums text-[var(--wk-ink)]">{points.toLocaleString('fr-FR')}</dd></div>
          </dl>

          <div className="mt-6 border-t border-[rgba(26,21,18,0.08)] pt-5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <Coins className="h-4 w-4" style={{ color: 'var(--wk-accent)' }} />
              <h2 className="text-base font-semibold" style={{ marginBottom: 0 }}>Convertir des points</h2>
              <span className="basis-full text-sm text-[rgba(26,21,18,0.55)] sm:basis-auto">100 points = 1 gemme</span>
            </div>

            {canConvert ? (
              <>
                <div className="mt-4 flex items-center gap-3">
                  <Slider
                    aria-label="Points à convertir"
                    value={[Math.min(pointsToConvert, maxConvert)]}
                    onValueChange={(value: number[]) => setPointsToConvert(value[0])}
                    min={100}
                    max={Math.max(maxConvert, 100)}
                    step={100}
                    className="flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => setPointsToConvert(maxConvert)}
                    className="rounded-full border border-[rgba(26,21,18,0.14)] px-3 py-1 text-xs font-semibold transition-[transform,border-color] duration-150 ease-out hover:border-[var(--wk-accent)] active:scale-[0.97]"
                  >
                    Tout
                  </button>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-[rgba(26,21,18,0.62)]">
                    <span className="font-semibold tabular-nums text-[var(--wk-ink)]">{pointsToConvert.toLocaleString('fr-FR')}</span> points
                    <span className="mx-1.5">→</span>
                    <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-[var(--wk-ink)]">{gemsFromPoints} <Gem size={14} /></span>
                  </p>
                  <Button
                    onClick={convertPointsToGems}
                    disabled={converting || pointsToConvert > points}
                    className="rounded-full px-6 transition-transform duration-150 ease-out active:scale-[0.97]"
                  >
                    {converting ? 'Conversion…' : 'Convertir'}
                  </Button>
                </div>
              </>
            ) : (
              <p className="mt-3 text-sm text-[rgba(26,21,18,0.62)]">
                Il te faut au moins 100 points pour une gemme. Encore {100 - points} points : réponds sur le forum ou termine un quiz.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col rounded-3xl border border-[rgba(26,21,18,0.08)] bg-white p-5 sm:p-6 md:p-7">
          <p className="font-mono-ui text-[11px] uppercase tracking-[0.18em] text-[rgba(26,21,18,0.5)]">Aperçu de ton profil</p>
          <div className="mt-4 flex flex-1 flex-col items-center justify-center gap-1 rounded-2xl bg-[var(--wk-paper)] p-6">
            <ProfileAvatar
              username={userData?.username || ''}
              points={points}
              size="large"
              userId={userData?.id}
              customization={customization || undefined}
            />
          </div>
        </div>
      </section>

      {/* Photo de profil du membre (bénévoles) — prioritaire sur tout le reste */}
      <CustomPhotoCard onChange={loadGemData} />

      {/* Solde toujours visible pendant qu'on parcourt la boutique */}
      <div className="pointer-events-none sticky top-24 z-30 -mb-14 flex justify-end pr-3">
        <span className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[rgba(26,21,18,0.08)] bg-white/95 px-3.5 py-2 text-sm font-semibold shadow-[0_6px_20px_rgba(26,21,18,0.1)] backdrop-blur">
          <Gem size={16} />
          <span className="tabular-nums">{balance}</span>
          <span className="font-normal text-[rgba(26,21,18,0.55)]">disponible{balance > 1 ? 's' : ''}</span>
        </span>
      </div>

      {/* Couleurs de pseudo */}
      <div className="rounded-3xl border border-[rgba(26,21,18,0.08)] bg-white p-5 sm:p-6 md:p-7">
        <div className="flex items-center gap-2 mb-1">
          <Palette className="h-5 w-5" style={{ color: 'var(--wk-accent)' }} />
          <h2 className="font-serif-display text-2xl leading-none" style={{ marginBottom: 0 }}>Couleur du pseudo</h2>
        </div>
        <p className="text-[rgba(26,21,18,0.62)] mb-6">Ton pseudo tel qu&apos;il apparaîtra partout sur le site.</p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {USERNAME_STYLES.map((option) => {
            const bp = getItemButtonProps('usernameColor', option.type, option.price);
            const fx = namePreview(option.type, customColor, userData?.username || 'MonPseudo');
            return (
              <div
                key={option.type}
                className={`flex flex-col gap-3 rounded-2xl border p-3 ${
                  bp.state === 'equipped' ? 'border-[var(--wk-accent)] ring-1 ring-[var(--wk-accent)]' : 'border-[rgba(26,21,18,0.1)]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{option.label}</p>
                    <p className="text-xs text-[rgba(26,21,18,0.55)]">{option.animated ? 'Animé' : 'Fixe'}</p>
                  </div>
                  <RarityChip rarity={option.rarity} />
                </div>
                <div className="flex h-14 items-center justify-center gap-2 overflow-hidden rounded-xl bg-[var(--wk-paper)] px-2">
                  {option.type === 'custom' && (
                    <input
                      type="color"
                      aria-label="Choisir ta couleur"
                      value={customColor}
                      onChange={(e) => setCustomColor(e.target.value)}
                      className="h-7 w-7 shrink-0 cursor-pointer rounded-full border-0 bg-transparent p-0"
                    />
                  )}
                  <span {...fx} className={`text-lg ${fx.className}`}>
                    {userData?.username || 'MonPseudo'}
                  </span>
                </div>
                <ShopButton {...bp} onClick={() => purchaseCustomization('usernameColor', option.type)} />
              </div>
            );
          })}
        </div>
      </div>

      {/* Contours simples */}
      <div className="rounded-3xl border border-[rgba(26,21,18,0.08)] bg-white p-5 sm:p-6 md:p-7">
        <div className="flex items-center gap-2 mb-1">
          <Crown className="h-5 w-5" style={{ color: 'var(--wk-accent)' }} />
          <h2 className="font-serif-display text-2xl leading-none" style={{ marginBottom: 0 }}>Contours de profil</h2>
        </div>
        <p className="text-[rgba(26,21,18,0.62)] mb-6">Un cadre autour de ton avatar.</p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {SIMPLE_BORDERS.map((border) => {
            const bp = getItemButtonProps('profileBorder', border.id, border.price);
            return (
              <div
                key={border.id}
                className={`flex flex-col gap-3 rounded-2xl border p-3 text-center ${
                  bp.state === 'equipped' ? 'border-[var(--wk-accent)] ring-1 ring-[var(--wk-accent)]' : 'border-[rgba(26,21,18,0.1)]'
                }`}
              >
                <div className="flex justify-end"><RarityChip rarity={border.rarity} /></div>
                <div className="flex h-12 items-center justify-center">
                  {border.file ? (
                    <Image src={`/profile/contour/${border.file}`} alt="" width={44} height={44} unoptimized />
                  ) : (
                    <Crown className={`h-9 w-9 ${border.iconColor}`} />
                  )}
                </div>
                <div>
                  <p className="text-sm font-semibold leading-tight">{border.label}</p>
                  <p className="text-xs text-[rgba(26,21,18,0.55)]">{border.file ? 'Animé' : 'Fixe'}</p>
                </div>
                <ShopButton {...bp} onClick={() => purchaseCustomization('profileBorder', border.id)} />
              </div>
            );
          })}
        </div>
      </div>

      {/* Contours animés, dessinés en SVG (components/ui/frames) */}
      <div className="rounded-3xl border border-[rgba(26,21,18,0.08)] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-serif-display text-2xl leading-none">Contours animés</h3>
          <span className="rounded-full bg-[rgba(255,106,26,0.12)] px-2.5 py-1 text-xs font-bold text-[#c24a0a]">Nouveau</span>
        </div>
        <p className="mt-2 text-sm text-[rgba(26,21,18,0.62)]">
          Dessinés à la main, animés en continu, nets à toutes les tailles.
        </p>
        <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {ANIMATED_FRAMES.map((frame, i) => {
            const bp = getItemButtonProps('profileBorder', frame.id, frame.price);
            return (
              <div
                key={frame.id}
                className={`relative flex flex-col items-center rounded-2xl border bg-[var(--wk-paper)] p-4 pt-8 text-center ${
                  bp.state === 'equipped' ? 'border-[var(--wk-accent)] ring-1 ring-[var(--wk-accent)]' : 'border-[rgba(26,21,18,0.08)]'
                }`}
              >
                <span className="absolute right-3 top-3"><RarityChip rarity={frame.rarity as ShopRarity} /></span>
                {frame.tag && (
                  <span className="absolute left-3 top-3 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[rgba(26,21,18,0.6)]">
                    {frame.tag === 'partenaire' ? 'Partenaire' : frame.tag === 'halloween' ? 'Halloween 2026' : 'Hommage anime'}
                  </span>
                )}
                {/* Aperçu vivant : le contour autour d'un avatar d'exemple */}
                <div className="relative my-4 h-20 w-20">
                  <div
                    className="h-full w-full rounded-full"
                    style={{
                      transform: 'scale(.85)',
                      background: `linear-gradient(135deg, hsl(${(i * 37) % 360} 75% 78%), hsl(${(i * 37 + 40) % 360} 70% 58%))`
                    }}
                  />
                  <AnimatedFrame id={frame.id} />
                </div>
                <p className="text-sm font-bold">{frame.label}</p>
                <p className="mt-1 min-h-[2.5rem] text-xs leading-snug text-[rgba(26,21,18,0.6)]">{frame.description}</p>
                <ShopButton {...bp} className="mt-3" onClick={() => purchaseCustomization('profileBorder', frame.id)} />
              </div>
            );
          })}
        </div>
      </div>

      {/* Accessoires de l'avatar Blobatar */}
      {userData?.id && (
        <AvatarAccessoryShop
          userId={userData.id}
          look={equipped.avatarLook}
          hasProfileImage={!!equipped.profileImage || !!customization?.customPhoto?.isActive}
          getButtonProps={getItemButtonProps}
          onAction={purchaseCustomization}
        />
      )}

      {/* Badge de profil */}
      <div className="rounded-3xl border border-[rgba(26,21,18,0.08)] bg-white p-5 sm:p-6 md:p-7">
        <div className="flex items-center gap-2 mb-1">
          <Award className="h-5 w-5" style={{ color: 'var(--wk-accent)' }} />
          <h2 className="font-serif-display text-2xl leading-none" style={{ marginBottom: 0 }}>Badge de profil</h2>
        </div>
        <p className="text-[rgba(26,21,18,0.62)] mb-4">
          Affiche un badge à côté de ton pseudo.{' '}
          {!badgeFeatureUnlocked && (
            <>Déblocage : 5 <Gem size={14} /> (une seule fois).{' '}</>
          )}
          Un changement par jour.
        </p>

        {/* Badge actuel */}
        {selectedBadge && (() => {
          const badge = earnedBadges.find(b => b.slug === selectedBadge);
          return badge ? (
            <div className="flex items-center gap-3 p-3 rounded-xl mb-4" style={{ background: 'var(--wk-paper)', border: '1px solid rgba(26,21,18,0.08)' }}>
              <Image src={badge.icon} alt={badge.name} width={32} height={32} className="w-8 h-8 object-contain" />
              <div className="flex-1">
                <p className="text-sm font-medium" >{badge.name}</p>
                <p className="text-xs" >Badge actuel</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleSelectBadge(null)}
                disabled={selectingBadge}
                className="text-xs gap-1"
              >
                <X className="w-3 h-3" />
                Retirer
              </Button>
            </div>
          ) : null;
        })()}

        {earnedBadges.length > 0 ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
            {earnedBadges.map((badge) => {
              const isActive = selectedBadge === badge.slug;
              return (
                <button
                  key={badge.slug}
                  onClick={() => {
                    if (!isActive) handleSelectBadge(badge.slug);
                  }}
                  disabled={isActive || selectingBadge}
                  className={`relative aspect-square rounded-xl border-2 p-2 flex flex-col items-center justify-center gap-1.5 transition-[transform,border-color] duration-150 ease-out active:scale-[0.97] ${
                    isActive
                      ? 'border-[var(--wk-accent)] bg-[rgba(255,106,26,0.06)]'
                      : 'border-[rgba(26,21,18,0.1)] bg-white hover:border-[rgba(255,106,26,0.5)]'
                  } ${selectingBadge && !isActive ? 'opacity-60' : ''}`}
                >
                  {isActive && (
                    <div className="absolute top-1 left-1">
                      <Star className="w-3.5 h-3.5 text-[var(--wk-accent)] fill-[var(--wk-accent)]" />
                    </div>
                  )}
                  <Image
                    src={badge.icon}
                    alt={badge.name}
                    width={40}
                    height={40}
                    className="w-10 h-10 object-contain"
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                  <p className="text-[10px] sm:text-xs font-medium text-center leading-tight line-clamp-2 text-[var(--wk-ink)]">
                    {badge.name}
                  </p>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-6 rounded-xl" style={{ background: 'var(--wk-paper)' }}>
            <Award className="w-8 h-8 mx-auto mb-2 text-gray-300" />
            <p className="text-sm" >Aucun badge obtenu pour le moment.</p>
            <p className="text-xs mt-1" >Termine des objectifs pour débloquer des badges.</p>
          </div>
        )}
      </div>

      {/* Historique des transactions */}
      <div className="rounded-3xl border border-[rgba(26,21,18,0.08)] bg-white p-5 sm:p-6 md:p-7">
        <div className="flex items-center gap-2 mb-1">
          <Coins className="h-5 w-5" style={{ color: 'var(--wk-accent)' }} />
          <h2 className="font-serif-display text-2xl leading-none" style={{ marginBottom: 0 }}>Historique</h2>
        </div>
        <p className="text-[rgba(26,21,18,0.62)] mb-6">Toutes tes conversions et tes achats.</p>
        <Button
          onClick={toggleHistory}
          variant="outline"
          className="w-full mb-4 rounded-xl"
        >
          {showHistory ? "Masquer l'historique" : "Afficher l'historique"}
        </Button>

        {showHistory && (
          <div className="space-y-3">
            {historyLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 mx-auto mb-2" style={{ borderColor: 'var(--wk-accent)' }}></div>
                <p className="text-[rgba(26,21,18,0.62)]">Chargement de l&apos;historique...</p>
              </div>
            ) : transactions.length > 0 ? (
              transactions.map((transaction) => {
                const status = formatTransactionStatus(transaction.status);
                return (
                  <div key={transaction.id} className="rounded-xl p-4" style={{ background: 'var(--wk-paper)', border: '1px solid rgba(26,21,18,0.08)' }}>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${status.color}`}>
                          {status.label}
                        </span>
                        <span className="text-[rgba(26,21,18,0.62)] text-sm">
                          {formatTransactionType(transaction.type)}
                        </span>
                      </div>
                      <div className={`text-sm font-medium ${
                        transaction.gems > 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}>
                        {transaction.gems > 0 ? '+' : ''}{transaction.gems} gemmes
                      </div>
                    </div>

                    <p className="text-sm mb-2" >{transaction.description}</p>

                    <div className="flex items-center justify-between text-xs text-[rgba(26,21,18,0.55)]">
                      <span>{new Date(transaction.createdAt).toLocaleDateString('fr-FR')}</span>

                      {transaction.partnerName && (
                        <span style={{ color: '#2f86b3' }}>Partenaire: {transaction.partnerName}</span>
                      )}

                      {transaction.promoCode && (
                        <span className="text-purple-600">Code: {transaction.promoCode}</span>
                      )}
                    </div>

                    {transaction.justification && (
                      <div className="mt-2 p-2 rounded-lg text-xs" style={{ background: '#eaf6fb', color: '#2f86b3' }}>
                        <strong>Justification:</strong> {transaction.justification}
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="text-center py-8 text-[rgba(26,21,18,0.62)]">
                Aucune transaction trouvée
              </div>
            )}
          </div>
        )}
      </div>

    </div>
  );
};

export default GemManager;
