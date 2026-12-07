"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import ChestAnimation from "./ChestAnimation";

type ChestKind = "common" | "rare" | "epic" | "legendary";

interface ClaimedReward {
    type: "points" | "gems" | "mushrooms" | "chest" | "badge";
    amount?: number;
    chestType?: ChestKind;
    badgeSlug?: string;
    reward?: { rewardType: string; amount?: number; cosmeticType?: string; cosmeticId?: string };
}

function describe(rewards: ClaimedReward[]): string {
    const parts = rewards
        .filter((r) => r.type !== "chest")
        .map((r) => {
            if (r.type === "points") return `${r.amount} points`;
            if (r.type === "gems") return `${r.amount} diamant${(r.amount ?? 0) > 1 ? "s" : ""}`;
            if (r.type === "mushrooms") return `${r.amount} champignon${(r.amount ?? 0) > 1 ? "s" : ""}`;
            if (r.type === "badge") return "un badge collector";
            return null;
        })
        .filter(Boolean);
    return parts.join(", ");
}

/**
 * Réclamation d'une quête, partagée par le panneau des quêtes et les Missions de Guilde.
 * S'il y a un coffre, son ouverture s'affiche ; les autres gains passent dans un toast.
 * Avant, les Missions de Guilde se contentaient d'un toast « un coffre rare » : le
 * contenu du coffre était versé sans que l'élève sache ce qu'il avait gagné.
 */
export function useQuestClaim(onDone: () => void | Promise<void>) {
    const [claiming, setClaiming] = useState<string | null>(null);
    const [chest, setChest] = useState<{ chestType: ChestKind; reward: NonNullable<ClaimedReward["reward"]> } | null>(null);

    const claim = useCallback(
        async (questId: string) => {
            if (claiming) return;
            setClaiming(questId);
            try {
                const res = await fetch(`/api/quests/${questId}/claim`, { method: "POST" });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    toast.error(data.error || "Erreur lors de la réclamation");
                    return;
                }
                const rewards: ClaimedReward[] = data.rewards || [];
                const text = describe(rewards);
                const opened = rewards.find((r) => r.type === "chest" && r.reward);
                if (text) toast.success(`Récompenses reçues : ${text}`);
                else if (!opened) toast.success("Récompenses reçues !");
                if (opened?.reward) {
                    setChest({ chestType: opened.chestType || "common", reward: opened.reward });
                } else {
                    await onDone();
                }
            } catch {
                toast.error("Erreur lors de la réclamation");
            } finally {
                setClaiming(null);
            }
        },
        [claiming, onDone],
    );

    const overlay = chest ? (
        <ChestAnimation
            chestType={chest.chestType}
            reward={chest.reward}
            onClose={async () => {
                setChest(null);
                await onDone();
            }}
        />
    ) : null;

    return { claim, claiming, overlay };
}
