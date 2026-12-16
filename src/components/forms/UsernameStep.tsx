"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { normalizeUsername, validateUsername } from "@/lib/username";

const INPUT_CLASS = "h-11 rounded-xl bg-white font-mono focus-visible:ring-2 focus-visible:ring-orange-500/25 focus-visible:border-orange-500";

/**
 * « Choisis ton pseudo » : pour un compte créé via Discord, le pseudo a été
 * deviné à partir du nom Discord. L'élève le garde d'un clic ou le change.
 */
export default function UsernameStep({
    proposed,
    onDone,
}: {
    proposed: string;
    /** Appelé une fois le pseudo enregistré (le nouveau, ou la proposition gardée). */
    onDone: () => void | Promise<void>;
}) {
    const [value, setValue] = useState(proposed);
    const [saving, setSaving] = useState(false);
    const [serverError, setServerError] = useState<string | null>(null);
    const [suggestions, setSuggestions] = useState<string[]>([]);

    const normalized = normalizeUsername(value);
    const unchanged = normalized === proposed;
    const validation = validateUsername(normalized);
    // Erreur de forme affichée seulement une fois qu'il y a quelque chose à corriger
    const formError = value && !validation.isValid ? validation.error : undefined;
    const error = formError ?? serverError ?? undefined;

    const submit = async () => {
        if (!validation.isValid || saving) return;
        setSaving(true);
        setServerError(null);
        setSuggestions([]);
        try {
            const res = await fetch("/api/user/username", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                // Corps vide = on garde la proposition, sans revérifier sa disponibilité
                body: JSON.stringify(unchanged ? {} : { username: normalized }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setServerError(data?.error || "Impossible d'enregistrer ce pseudo. Réessaie.");
                setSuggestions(Array.isArray(data?.suggestions) ? data.suggestions : []);
                return;
            }
            await onDone();
        } catch {
            setServerError("Impossible de joindre le serveur. Vérifie ta connexion et réessaie.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
                e.preventDefault();
                void submit();
            }}
        >
            <div className="space-y-1.5">
                <label htmlFor="onboarding-username" className="text-sm font-medium text-gray-800">
                    Ton pseudo
                </label>
                <Input
                    id="onboarding-username"
                    value={value}
                    onChange={(e) => {
                        setValue(e.target.value);
                        setServerError(null);
                        setSuggestions([]);
                    }}
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={30}
                    disabled={saving}
                    aria-invalid={!!error}
                    aria-describedby="onboarding-username-help"
                    className={INPUT_CLASS}
                />
                <div id="onboarding-username-help" className="min-h-4 text-xs">
                    {error ? (
                        <p className="text-red-600" role="alert">{error}</p>
                    ) : value && normalized !== value ? (
                        <p className="text-gray-500">
                            Sera enregistré comme <span className="rounded bg-gray-100 px-1 font-mono">{normalized}</span>
                        </p>
                    ) : (
                        <p className="text-gray-500">Visible par la communauté. Lettres, chiffres et _.</p>
                    )}
                </div>
            </div>

            {suggestions.length > 0 && (
                <div className="wk-auth-in -mt-2 flex flex-wrap items-center gap-2">
                    <span className="text-xs text-gray-500">Libres :</span>
                    {suggestions.map((s) => (
                        <button
                            key={s}
                            type="button"
                            onClick={() => {
                                setValue(s);
                                setServerError(null);
                                setSuggestions([]);
                            }}
                            className="wk-press rounded-full bg-orange-50 px-2.5 py-1 font-mono text-xs text-orange-700 ring-1 ring-orange-200 hover:bg-orange-100"
                        >
                            {s}
                        </button>
                    ))}
                </div>
            )}

            <button
                type="submit"
                disabled={saving || !validation.isValid}
                className="wk-btn-ink wk-press w-full justify-center !py-3 disabled:opacity-50 disabled:pointer-events-none"
            >
                {saving ? (
                    <><Loader2 className="h-4 w-4 animate-spin" /> Enregistrement…</>
                ) : unchanged ? (
                    <>Garder <span className="font-mono">{proposed}</span></>
                ) : (
                    "Valider ce pseudo"
                )}
            </button>
        </form>
    );
}
