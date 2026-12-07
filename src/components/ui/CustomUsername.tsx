"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { getRoleIconPath } from "@/lib/roleIcon";
import { fetchCustomization } from "@/lib/customizationClient";
import { usernameStyle } from "@/lib/usernameStyle";

interface CustomUsernameProps {
    username: string;
    userId: string;
    className?: string;
    role?: string; // Rôle de l'utilisateur pour afficher l'icône
}

interface ProfileCustomization {
    usernameColor: {
        type: 'solid' | 'gradient' | 'rainbow' | 'neon' | 'automne' | 'galaxy' | 'fire' | 'ice' | 'lightning' | 'cosmic' | 'diamond' | 'legendary' | 'glitch' | 'stardust' | 'nitro' | 'typewriter' | 'custom';
        value: string;
        isActive: boolean;
    };
}

const CustomUsername: React.FC<CustomUsernameProps> = ({ username, userId, className = '', role }) => {
    const [customization, setCustomization] = useState<ProfileCustomization | null>(null);
    const [badgeIcon, setBadgeIcon] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (userId) {
            loadCustomization();
        }
    }, [userId]);

    const loadCustomization = async () => {
        try {
            setLoading(true);
            const response = await fetch('/api/gems/balance');
            if (response.ok) {
                const data = await response.json();
                if (data.success && data.data.user.id === userId) {
                    setCustomization(data.data.customization);
                }
            }
            // Badge sélectionné — regroupé avec les autres pseudos de la page
            const custData = await fetchCustomization(userId);
            if (custData?.selectedBadgeIcon) {
                setBadgeIcon(custData.selectedBadgeIcon);
            }
        } catch (error) {
            console.error('Erreur lors du chargement de la personnalisation:', error);
        } finally {
            setLoading(false);
        }
    };


    if (loading) {
        return (
            <Link href={`/compte/${userId}`}>
                <span className={`hover:underline cursor-pointer ${className}`}>{username}</span>
            </Link>
        );
    }

    const roleIconPath = getRoleIconPath(role);
    const nameFx = usernameStyle(customization?.usernameColor, username);

    return (
        <>
            <Link href={`/compte/${userId}`} className="inline-flex items-center gap-1.5">
                <span
                    {...nameFx}
                    className={`font-semibold hover:underline cursor-pointer ${className} ${nameFx.className}`}
                    style={nameFx.className ? nameFx.style : { color: '#374151' }}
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
            </Link>
            
        </>
    );
};

export default CustomUsername;
