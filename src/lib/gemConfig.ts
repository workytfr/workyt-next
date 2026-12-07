import { ANIMATED_FRAMES } from '@/lib/profileFrames';

// Configuration du système de gemmes
export const GEM_CONFIG = {
  // Taux de conversion points → gemmes
  CONVERSION_RATE: 100, // 100 points = 1 gemme
  
  /**
   * Prix des personnalisations en gemmes : SOURCE UNIQUE (serveur et boutique).
   * Même grille pour toute la boutique (accessoires d'avatar : lib/avatarLook) :
   *   commun 2-5 · rare 8-15 · épique 20-35 · légendaire 40-50 · partenaire 5.
   * Repère : 100 points = 1 gemme, un élève actif gagne environ 1 gemme par jour.
   * Une image Foxy remplace tout l'avatar : elle vaut plus qu'un accessoire.
   */
  PRICES: {
    usernameColor: {
      // Couleurs basiques
      solid: 3,
      gradient: 5,
      custom: 8,

      // Couleurs spéciales
      rainbow: 10,
      neon: 12,
      automne: 15,
      galaxy: 25,
      fire: 30,
      ice: 30,
      lightning: 35,
      cosmic: 35,
      diamond: 45,
      legendary: 50,

      // Styles typographiques
      typewriter: 20,
      glitch: 35,
      stardust: 35,
      nitro: 50
    },
    // Les images Foxy sont devenues des tenues d'avatar (lib/avatarLook, lib/foxySkins)
    profileBorder: {
      silver: 3,
      gold: 5,
      halloween_pumpkins_apng: 8,
      fumee: 12,
      eclair_green: 20,
      poison_orange: 25,
      // Contours animés : le prix vit dans lib/profileFrames, une seule source
      ...Object.fromEntries(ANIMATED_FRAMES.map((f) => [f.id, f.price]))
    } as Record<string, number>
  },
  
  // Limites et contraintes
  LIMITS: {
    minPointsForConversion: 100,
    maxPointsPerConversion: 10000,
    maxGemsPerUser: 1000
  },
  
  // Types de personnalisations disponibles
  CUSTOMIZATION_TYPES: {
    usernameColor: ['solid', 'gradient', 'rainbow', 'neon', 'automne', 'galaxy', 'fire', 'ice', 'lightning', 'cosmic', 'diamond', 'legendary', 'glitch', 'stardust', 'nitro', 'typewriter', 'custom'],
    profileBorder: [
      'gold', 'silver', 'eclair_green', 'fumee', 'poison_orange', 'bronze', 'rainbow', 'halloween_pumpkins_apng',
      ...ANIMATED_FRAMES.map((f) => f.id)
    ]
  },
  
  // Couleurs par défaut
  DEFAULT_COLORS: {
    solid: '#3B82F6',
    gradient: '#3B82F6',
    rainbow: 'rainbow',
    neon: '#00FF00',
    automne: '#FF6B35',
    galaxy: '#4C1D95',
    fire: '#DC2626',
    ice: '#0EA5E9',
    lightning: '#F59E0B',
    cosmic: '#7C3AED',
    diamond: '#10B981',
    legendary: '#F97316',
    custom: '#FF6B6B'
  },
  
  // Messages d'erreur
  MESSAGES: {
    insufficientPoints: 'Points insuffisants pour la conversion',
    insufficientGems: 'Gemmes insuffisantes pour cet achat',
    invalidAmount: 'Montant invalide',
    conversionSuccess: 'Conversion réussie !',
    purchaseSuccess: 'Achat réussi !'
  }
};

// Fonctions utilitaires
export const gemUtils = {
  // Calculer les gemmes à recevoir pour un nombre de points
  calculateGemsFromPoints: (points: number): number => {
    return Math.floor(points / GEM_CONFIG.CONVERSION_RATE);
  },
  
  // Calculer les points nécessaires pour un nombre de gemmes
  calculatePointsFromGems: (gems: number): number => {
    return gems * GEM_CONFIG.CONVERSION_RATE;
  },
  
  // Vérifier si un montant de points est valide pour la conversion
  isValidPointsAmount: (points: number): boolean => {
    return points >= GEM_CONFIG.LIMITS.minPointsForConversion && 
           points <= GEM_CONFIG.LIMITS.maxPointsPerConversion &&
           points % GEM_CONFIG.CONVERSION_RATE === 0;
  },
  
  // Obtenir le prix d'une personnalisation
  getCustomizationPrice: (itemType: string, itemValue?: string): number => {
    if (itemType === 'usernameColor' && itemValue) {
      return GEM_CONFIG.PRICES.usernameColor[itemValue as keyof typeof GEM_CONFIG.PRICES.usernameColor] || 0;
    }
    
    if (itemType === 'profileBorder' && itemValue) {
      return GEM_CONFIG.PRICES.profileBorder[itemValue as keyof typeof GEM_CONFIG.PRICES.profileBorder] || 0;
    }
    
    return 0;
  },
  
  // Formater le nombre de gemmes pour l'affichage
  formatGems: (gems: number): string => {
    if (gems < 1000) return gems.toString();
    if (gems < 1000000) return (gems / 1000).toFixed(1) + 'k';
    return (gems / 1000000).toFixed(1) + 'M';
  }
};

export default GEM_CONFIG;
