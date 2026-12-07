"use client";

import React, { useState, useEffect } from "react";
import { getRoleIconPath } from "@/lib/roleIcon";
import Image from "next/image";
import { fetchCustomization } from "@/lib/customizationClient";
import { usernameStyle } from "@/lib/usernameStyle";

// Interface pour les personnalisations
interface ProfileCustomization {
    usernameColor: {
        type: 'solid' | 'gradient' | 'rainbow' | 'neon' | 'automne' | 'galaxy' | 'fire' | 'ice' | 'lightning' | 'cosmic' | 'diamond' | 'legendary' | 'glitch' | 'stardust' | 'nitro' | 'typewriter' | 'custom';
        value: string;
        isActive: boolean;
    };
}

interface UsernameDisplayProps {
    username: string;
    userId?: string;
    className?: string;
    customization?: ProfileCustomization;
    role?: string;
    selectedBadgeIcon?: string | null;
}

const UsernameDisplay: React.FC<UsernameDisplayProps> = ({
    username,
    userId,
    className = "",
    customization: propCustomization,
    role,
    selectedBadgeIcon: propBadgeIcon
}) => {
    const [customization, setCustomization] = useState<ProfileCustomization | null>(null);
    const [badgeIcon, setBadgeIcon] = useState<string | null>(propBadgeIcon || null);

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
            // Regroupé avec les autres pseudos de la page (voir customizationClient)
            const data = await fetchCustomization(userId);
            if (data) {
                setCustomization(data.customization as any);
                if (data.selectedBadgeIcon) {
                    setBadgeIcon(data.selectedBadgeIcon);
                }
            }
        } catch (error) {
            console.error('Erreur lors du chargement de la personnalisation:', error);
        }
    };


    const roleIconPath = getRoleIconPath(role);
    const nameFx = usernameStyle((customization || propCustomization)?.usernameColor, username);

    return (
        <>
            <span className="inline-flex items-center gap-1.5">
                <span
                    {...nameFx}
                    className={`${className} ${nameFx.className}`}
                >
                    {username}
                </span>
                {roleIconPath ? (
                    <Image
                        src={roleIconPath}
                        alt={`Rôle ${role}`}
                        width={16}
                        height={16}
                        className="rounded-full flex-shrink-0"
                    />
                ) : badgeIcon ? (
                    <Image
                        src={badgeIcon}
                        alt="Badge"
                        width={16}
                        height={16}
                        className="flex-shrink-0"
                    />
                ) : null}
            </span>

        </>
    );
};

export default UsernameDisplay;

