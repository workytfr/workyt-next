import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { hasPermission } from "@/lib/roles";
import BADGES from "@/data/badges";

/** Session de l'équipe qui gère les missions ponctuelles, ou null. */
export async function missionStaff() {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return null;
    if (!(await hasPermission(session.user, "quest.manage"))) return null;
    return session.user;
}

const CHESTS = ["common", "rare", "epic", "legendary"] as const;

export interface MissionInput {
    name: string;
    description: string;
    proofPrompt?: string;
    action: "photo_proof";
    startDate: Date;
    endDate: Date;
    rewards: { type: string; amount?: number; chestType?: string; badgeSlug?: string }[];
    rafflePrize?: string;
    isActive: boolean;
}

/**
 * Valide le formulaire de mission. Renvoie un message d'erreur lisible ou la mission propre.
 * Les montants sont bornés : une faute de frappe (5000 diamants) coûte cher une fois réclamée.
 */
export function parseMission(body: any): { error: string } | { mission: MissionInput } {
    const name = String(body?.name ?? "").trim();
    const description = String(body?.description ?? "").trim();
    if (name.length < 3) return { error: "Donne un nom à la mission." };
    if (description.length < 10) return { error: "Décris la mission en une phrase ou deux." };

    const startDate = new Date(body?.startDate);
    const endDate = new Date(body?.endDate);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
        return { error: "Dates de début et de fin requises." };
    }
    if (endDate <= startDate) return { error: "La fin doit être après le début." };

    const rewards: MissionInput["rewards"] = [];
    const n = (v: unknown, max: number) => Math.min(Math.max(Math.round(Number(v) || 0), 0), max);
    const points = n(body?.points, 2000);
    const gems = n(body?.gems, 50);
    const mushrooms = n(body?.mushrooms, 10);
    if (points) rewards.push({ type: "points", amount: points });
    if (gems) rewards.push({ type: "gems", amount: gems });
    if (mushrooms) rewards.push({ type: "mushrooms", amount: mushrooms });
    if (body?.chestType) {
        if (!CHESTS.includes(body.chestType)) return { error: "Coffre inconnu." };
        rewards.push({ type: "chest", chestType: body.chestType });
    }
    if (body?.badgeSlug) {
        if (!BADGES.some((b) => b.slug === body.badgeSlug)) return { error: "Badge inconnu." };
        rewards.push({ type: "badge", badgeSlug: body.badgeSlug });
    }
    if (rewards.length === 0) return { error: "Ajoute au moins une récompense." };

    return {
        mission: {
            name: name.slice(0, 120),
            description: description.slice(0, 600),
            proofPrompt: String(body?.proofPrompt ?? "").trim().slice(0, 600) || undefined,
            action: "photo_proof",
            startDate,
            endDate,
            rewards,
            rafflePrize: String(body?.rafflePrize ?? "").trim().slice(0, 200) || undefined,
            isActive: body?.isActive !== false,
        },
    };
}
