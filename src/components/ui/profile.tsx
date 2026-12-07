"use client";

import React, { useState, useEffect } from "react";
import { Badge } from "./Badge";
import { getRoleIconPath } from "@/lib/roleIcon";
import { getPrestigeInfo } from "@/lib/rankSystem";
import PrestigeGem from "@/components/ui/PrestigeGem";
import { generatedAvatarUri } from "@/lib/blobatar";
import { sanitizeLook, type AvatarLook } from "@/lib/avatarLook";
import AnimatedFrame from "@/components/ui/frames/AnimatedFrame";
import { animatedFrameId } from "@/lib/profileFrames";
import { fetchCustomization } from "@/lib/customizationClient";
import { usernameStyle } from "@/lib/usernameStyle";

// Interface pour les personnalisations
interface ProfileCustomization {
    usernameColor: {
        type: 'solid' | 'gradient' | 'rainbow' | 'neon' | 'automne' | 'galaxy' | 'fire' | 'ice' | 'lightning' | 'cosmic' | 'diamond' | 'legendary' | 'glitch' | 'stardust' | 'nitro' | 'typewriter' | 'custom';
        value: string;
        isActive: boolean;
    };
    profileImage: {
        filename: string;
        isActive: boolean;
    };
    /** Photo envoyée par le membre — prioritaire sur toutes les autres images */
    customPhoto?: {
        url: string;
        isActive: boolean;
    };
    profileBorder: {
        filename: string;
        isActive: boolean;
    };
    /** Accessoires Blobatar achetés en boutique */
    avatarLook?: AvatarLook;
}

interface ProfileAvatarProps {
    username: string;
    image?: string;
    points?: number;
    /** @deprecated La pastille de points a été retirée (voir AuthorLevel) ; prop ignorée. */
    showPoints?: boolean;
    size?: "small" | "medium" | "large";
    userId?: string; // ID de l'utilisateur pour charger les personnalisations
    customization?: ProfileCustomization; // Personnalisations passées en props
    role?: string; // Rôle de l'utilisateur pour afficher l'icône
    /** size=large : ne pas afficher le pseudo sous l'avatar (la page l'affiche déjà en titre) */
    hideName?: boolean;
}

const sizeClasses = {
    small: "w-12 h-12 text-sm",
    medium: "w-10 h-10 text-base",
    large: "w-20 h-20 text-lg",
};

// Avatar génératif Blobatar (quand aucune photo de profil n'est active)
function GeneratedAvatar({ id, look, avatarSizeClass }: { id: string; look?: AvatarLook; avatarSizeClass: string }) {
    return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
            src={generatedAvatarUri(id, look)}
            alt=""
            className={`rounded-full object-cover w-full h-full ${avatarSizeClass}`}
        />
    );
}

const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
    username,
    image,
    points = 0,
    showPoints = true,
    size = "medium",
    userId,
    customization: propCustomization,
    role,
    hideName = false,
}) => {
    const [customization, setCustomization] = useState<ProfileCustomization | null>(null);
    const [loading, setLoading] = useState(false);

    // Charger les personnalisations si userId est fourni et pas de customization en props
    useEffect(() => {
        if (userId && !propCustomization && !customization) {
            loadCustomization();
        } else if (propCustomization) {
            setCustomization(propCustomization);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [userId, propCustomization]);

    const loadCustomization = async () => {
        if (!userId) return;
        
        try {
            setLoading(true);
            // Regroupé avec les autres avatars de la page et mis en cache 5 min
            // (voir customizationClient) : avant, chaque carte de cours ou de fiche
            // envoyait sa propre requête, parfois trois fois pour le même auteur.
            const data = await fetchCustomization(userId);
            if (data?.customization) {
                setCustomization(data.customization as ProfileCustomization);
            }
        } catch (error) {
            console.error('Erreur lors du chargement de la personnalisation:', error);
        } finally {
            setLoading(false);
        }
    };


    // Déterminer l'image de profil à afficher
    const getProfileImage = () => {
        const custom = customization || propCustomization;
        
        // Priorité 1 : la photo envoyée par le membre lui-même
        if (custom?.customPhoto?.isActive && custom.customPhoto.url) {
            return custom.customPhoto.url;
        }

        if (custom?.profileImage.isActive && custom.profileImage.filename) {
            return `/profile/${custom.profileImage.filename}`;
        }
        
        return image; // Retourner l'image passée en props si pas de personnalisation
    };

    // Déterminer le contour à afficher
    const getProfileBorder = () => {
        const custom = customization || propCustomization;
        
        if (custom?.profileBorder.isActive && custom.profileBorder.filename) {
            return `/profile/contour/${custom.profileBorder.filename}`;
        }
        
        return null;
    };

    const profileImage = getProfileImage();
    const profileBorder = getProfileBorder();
    // Contour dessiné en SVG (anim:<id>) : il remplace l'image du contour
    const animatedBorder = (() => {
        const custom = customization || propCustomization;
        return custom?.profileBorder?.isActive ? animatedFrameId(custom.profileBorder.filename) : null;
    })();

    // Contenu de l'avatar (cercle uniquement)
    const avatarContent = (
        <div className={`relative ${sizeClasses[size]} rounded-full`}>
                {/* Avatar principal (en arrière-plan) */}
                <div
                    className="rounded-full w-full h-full flex items-center justify-center overflow-hidden relative z-0"
                    style={{
                        transform: 'scale(0.85)',
                    }}
                >
                    {profileImage ? (
                        <img
                            src={profileImage}
                            alt={`${username}'s profile`}
                            className="w-full h-full object-cover rounded-full"
                        />
                    ) : (
                        <GeneratedAvatar
                            id={userId || username}
                            look={sanitizeLook((customization || propCustomization)?.avatarLook)}
                            avatarSizeClass={sizeClasses[size]}
                        />
                    )}
                </div>

                {/* Contour personnalisé (en premier plan) */}
                {animatedBorder ? (
                    <AnimatedFrame id={animatedBorder} />
                ) : profileBorder && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img 
                        src={profileBorder}
                        alt="Contour de profil"
                        className="absolute inset-0 w-full h-full z-10"
                    />
                )}
        </div>
    );

    const prestigeInfo = getPrestigeInfo(points);
    const nameFx = usernameStyle((customization || propCustomization)?.usernameColor, username);

    // Nom d'utilisateur (affiché en dehors du contour quand size=large)
    const usernameContent = size === "large" && !hideName && (
        <div className="mt-3 text-center">
            <div className="font-bold text-xl flex items-center justify-center gap-2">
                <span {...nameFx} className={nameFx.className}>{username}</span>
                {role && getRoleIconPath(role) && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={getRoleIconPath(role)!}
                        alt={`Rôle ${role}`}
                        width={20}
                        height={20}
                        className="rounded-full flex-shrink-0"
                    />
                )}
                {prestigeInfo.level > 0 && (
                    <span
                        className="flex-shrink-0 leading-none"
                        title={`Prestige ${prestigeInfo.displayLevel}`}
                    >
                        <PrestigeGem
                            color={prestigeInfo.color}
                            intensity={prestigeInfo.rankInTier}
                            size={22}
                        />
                    </span>
                )}
            </div>
        </div>
    );

    return (
        <>
            {/* size=large : ring uniquement autour de l'avatar, pas du nom */}
            {size === "large" ? (
                // Colonne : le pseudo reste sous l'avatar même si le parent est un flex horizontal.
                <div className="flex flex-col items-center">
                    <div className="rounded-full ring-4 ring-white shadow-lg w-fit">
                        {avatarContent}
                    </div>
                    {usernameContent}
                </div>
            ) : (
                <div className="relative">
                    {avatarContent}
                </div>
            )}

        </>
    );
};

export default ProfileAvatar;
