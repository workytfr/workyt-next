"use client";

import { useState, useEffect } from "react";
import { Check, Loader2 } from "lucide-react";
import { EducationIcon, EnseignantIcon, GroupeIcon, CommunicationIcon, BoussoleIcon } from "workyt-icons/react";

/**
 * Étape 2 de l'inscription : « Dis-nous qui tu es » (profil + parcours scolaire).
 * Entièrement facultative : le compte existe déjà. Affichée juste après la création
 * du compte (RegisterForm) et à la première connexion d'un compte Discord (OnboardingPrompt).
 */

const SELECT_CLASS =
    "w-full h-11 px-3 border border-gray-200 rounded-xl bg-white text-base md:text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500";

/** Même liste que PROFILE_TYPES dans models/User.ts (le modèle ne s'importe pas côté client). */
const PROFILE_OPTIONS = [
    { value: "eleve", label: "Élève ou étudiant", hint: "Cours et exercices à ton niveau", icon: EducationIcon },
    { value: "parent", label: "Parent", icon: GroupeIcon },
    { value: "enseignant", label: "Prof", icon: EnseignantIcon },
    { value: "benevole", label: "Bénévole", icon: CommunicationIcon },
    { value: "autre", label: "Autre", icon: BoussoleIcon },
] as const;
type ProfileTypeValue = (typeof PROFILE_OPTIONS)[number]["value"];

// Types pour la configuration des niveaux
interface LevelConfig {
    label: string;
    levels?: { value: string; label: string }[];
    subjects?: string[];
    commonSubjects?: string[];
    tracks?: { value: string; label: string }[];
    specialities?: { value: string; label: string }[];
    techTracks?: { value: string; label: string }[];
    proTracks?: { value: string; label: string }[];
    categories?: {
        key: string;
        label: string;
        levels: { value: string; label: string }[];
        tracks: { value: string; label: string }[];
    }[];
}

interface LevelsConfig {
    [key: string]: LevelConfig;
}

export default function OnboardingStep({ onDone, title = "Pour finir, tu es… ?" }: {
    /** Appelé après enregistrement ou « Passer » */
    onDone: () => void;
    title?: string;
}) {
    const [profileType, setProfileType] = useState<ProfileTypeValue | "">("");
    const [saving, setSaving] = useState<"save" | "skip" | null>(null);
    const [message, setMessage] = useState("");

    // Champs pour le profil académique
    const [levelsConfig, setLevelsConfig] = useState<LevelsConfig | null>(null);
    const [selectedCycle, setSelectedCycle] = useState("");
    const [selectedLevel, setSelectedLevel] = useState("");
    const [selectedTrack, setSelectedTrack] = useState("");
    const [selectedSpecialities, setSelectedSpecialities] = useState<string[]>([]);
    const [selectedCategory, setSelectedCategory] = useState(""); // Pour supérieur (BTS, BUT, etc.)

    // Charger la configuration des niveaux
    useEffect(() => {
        fetch("/api/curriculum/levels")
            .then((r) => r.json())
            .then((data) => setLevelsConfig(data))
            .catch(console.error);
    }, []);

    // Changer de cycle remet à zéro les champs qui en dépendent
    const changeCycle = (cycle: string) => {
        setSelectedCycle(cycle);
        setSelectedLevel("");
        setSelectedTrack("");
        setSelectedSpecialities([]);
        setSelectedCategory("");
    };

    // Obtenir les niveaux disponibles selon le cycle sélectionné
    const getAvailableLevels = () => {
        if (!levelsConfig || !selectedCycle) return [];
        const config = levelsConfig[selectedCycle];
        if (!config) return [];

        // Pour le supérieur, on regroupe par catégorie
        if (selectedCycle === 'superieur' && config.categories) {
            if (selectedCategory) {
                const category = config.categories.find(c => c.key === selectedCategory);
                return category?.levels || [];
            }
            return [];
        }

        return config.levels || [];
    };

    // Obtenir les filières disponibles
    const getAvailableTracks = () => {
        if (!levelsConfig || !selectedCycle) return [];
        const config = levelsConfig[selectedCycle];
        if (!config) return [];

        if (selectedCycle === 'superieur' && config.categories && selectedCategory) {
            const category = config.categories.find(c => c.key === selectedCategory);
            return category?.tracks || [];
        }

        // Pour le lycée, retourne les filières selon le niveau
        if (selectedCycle === 'lycee' && selectedLevel) {
            if (selectedLevel === '2nde') {
                return []; // Pas de filière en 2nde
            }
            if (selectedTrack) {
                // Si une filière est sélectionnée, retourne les options de cette filière
                if (selectedTrack === 'generale') {
                    return config.specialities || [];
                }
            }
        }

        return config.tracks || [];
    };

    // Obtenir les spécialités disponibles (pour lycée général)
    const getAvailableSpecialities = () => {
        if (!levelsConfig || selectedCycle !== 'lycee') return [];
        const config = levelsConfig['lycee'];
        if (!config || selectedLevel === '2nde') return [];
        if (selectedTrack !== 'generale') return [];
        return config.specialities || [];
    };

    // Rendu des sélecteurs de niveau
    const renderAcademicSelectors = () => {
        // Tuiles de même largeur : « Élève » (le cas le plus courant) en pleine largeur, puis 2 × 2.
        // Évite les pastilles qui se répartissent en 3 + 2 de largeurs inégales sur téléphone.
        const picker = (
            <div role="radiogroup" aria-labelledby="profile-type-label" className="grid grid-cols-2 gap-2">
                {PROFILE_OPTIONS.map((opt, i) => {
                    const active = profileType === opt.value;
                    const Icon = opt.icon;
                    return (
                        <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => {
                                // Un second clic désélectionne : la question reste facultative
                                const next = active ? "" : opt.value;
                                setProfileType(next);
                                setMessage("");
                                if (next !== "eleve") changeCycle("");
                            }}
                            className={`wk-press relative flex items-center gap-3 rounded-2xl px-3.5 text-left ring-1 outline-none transition-[background-color,box-shadow] duration-150 focus-visible:ring-2 focus-visible:ring-orange-400 ${
                                i === 0 ? "col-span-2 h-16" : "h-14"
                            } ${
                                active
                                    ? "bg-orange-50 ring-2 ring-orange-500"
                                    : "bg-white ring-gray-200 hover:ring-gray-300"
                            }`}
                        >
                            <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${active ? "bg-white text-orange-600" : "bg-[var(--wk-paper)] text-gray-700"}`}>
                                <Icon size={22} />
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className={`block text-sm font-semibold ${active ? "text-orange-800" : "text-gray-800"}`}>{opt.label}</span>
                                {"hint" in opt && <span className="block truncate text-xs text-gray-500">{opt.hint}</span>}
                            </span>
                            {active && (
                                <span className="wk-auth-in grid size-5 shrink-0 place-items-center rounded-full bg-orange-500 text-white">
                                    <Check className="h-3 w-3" strokeWidth={3} />
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>
        );

        if (profileType !== "eleve") return picker;

        if (!levelsConfig) {
            return (
                <div className="space-y-3">
                    {picker}
                    <div className="text-sm text-gray-500 py-2">Chargement des options…</div>
                </div>
            );
        }

        return (
            <div className="space-y-3">
                {picker}
                <div id="academic-fields" className="wk-auth-in space-y-3 rounded-xl bg-[var(--wk-paper)] p-3 ring-1 ring-black/5">
                <p className="text-sm font-medium text-gray-800">Ta classe <span className="font-normal text-gray-400">(facultatif)</span></p>

                {/* Sélection du cycle */}
                <select
                    value={selectedCycle}
                    onChange={(e) => changeCycle(e.target.value)}
                    className={SELECT_CLASS}
                >
                    <option value="">Collège, lycée, supérieur…</option>
                    <option value="cycle3">Collège (6ème)</option>
                    <option value="cycle4">Collège (5ème - 4ème - 3ème)</option>
                    <option value="lycee">Lycée</option>
                    <option value="superieur">Études Supérieures</option>
                </select>

                {/* Pour le supérieur : sélection de la catégorie */}
                {selectedCycle === 'superieur' && levelsConfig.superieur?.categories && (
                    <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        className={SELECT_CLASS}
                    >
                        <option value="">Type de formation...</option>
                        {levelsConfig.superieur.categories.map((cat) => (
                            <option key={cat.key} value={cat.key}>
                                {cat.label}
                            </option>
                        ))}
                    </select>
                )}

                {/* Sélection du niveau précis */}
                {selectedCycle && (selectedCycle !== 'superieur' || selectedCategory) && (
                    <select
                        value={selectedLevel}
                        onChange={(e) => setSelectedLevel(e.target.value)}
                        className={SELECT_CLASS}
                    >
                        <option value="">Niveau précis...</option>
                        {getAvailableLevels().map((level) => (
                            <option key={level.value} value={level.value}>
                                {level.label}
                            </option>
                        ))}
                    </select>
                )}

                {/* Pour le lycée : sélection de la filière */}
                {selectedCycle === 'lycee' && selectedLevel && selectedLevel !== '2nde' && (
                    <select
                        value={selectedTrack}
                        onChange={(e) => {
                            setSelectedTrack(e.target.value);
                            setSelectedSpecialities([]);
                        }}
                        className={SELECT_CLASS}
                    >
                        <option value="">Filière...</option>
                        {levelsConfig?.lycee?.tracks?.map((track) => (
                            <option key={track.value} value={track.value}>
                                {track.label}
                            </option>
                        ))}
                    </select>
                )}

                {/* Pour le lycée général : sélection des spécialités */}
                {selectedCycle === 'lycee' && selectedTrack === 'generale' && selectedLevel !== '2nde' && (
                    <div className="space-y-2">
                        <label className="text-xs text-gray-500">
                            Spécialités {selectedLevel === 'terminale' ? '(actuelles)' : ''}
                        </label>
                        <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-lg p-2 space-y-1">
                            {getAvailableSpecialities().map((spec) => (
                                <label
                                    key={spec.value}
                                    className="flex items-center gap-2 p-1.5 hover:bg-gray-50 rounded cursor-pointer"
                                >
                                    <input
                                        type="checkbox"
                                        value={spec.value}
                                        checked={selectedSpecialities.includes(spec.value)}
                                        onChange={(e) => {
                                            if (e.target.checked) {
                                                // Limite à 3 spécialités
                                                if (selectedSpecialities.length < 3) {
                                                    setSelectedSpecialities([...selectedSpecialities, spec.value]);
                                                }
                                            } else {
                                                setSelectedSpecialities(selectedSpecialities.filter(s => s !== spec.value));
                                            }
                                        }}
                                        className="rounded border-gray-300 text-orange-500 focus:ring-orange-500"
                                    />
                                    <span className="text-sm text-gray-700">{spec.label}</span>
                                </label>
                            ))}
                        </div>
                        {selectedSpecialities.length > 0 && (
                            <p className="text-xs text-gray-500">
                                {selectedSpecialities.length} spécialité(s) sélectionnée(s)
                                {selectedLevel !== 'terminale' && " (maximum 3)"}
                            </p>
                        )}
                    </div>
                )}

                {/* Pour le lycée technologique : sélection de la série */}
                {selectedCycle === 'lycee' && selectedTrack === 'technologique' && (
                    <select
                        value={selectedSpecialities[0] || ''}
                        onChange={(e) => setSelectedSpecialities([e.target.value])}
                        className={SELECT_CLASS}
                    >
                        <option value="">Série technologique...</option>
                        {levelsConfig?.lycee?.techTracks?.map((track) => (
                            <option key={track.value} value={track.value}>
                                {track.label}
                            </option>
                        ))}
                    </select>
                )}

                {/* Pour le lycée professionnel */}
                {selectedCycle === 'lycee' && selectedTrack === 'professionnelle' && (
                    <select
                        value={selectedSpecialities[0] || ''}
                        onChange={(e) => setSelectedSpecialities([e.target.value])}
                        className={SELECT_CLASS}
                    >
                        <option value="">Filière professionnelle...</option>
                        {levelsConfig?.lycee?.proTracks?.map((track) => (
                            <option key={track.value} value={track.value}>
                                {track.label}
                            </option>
                        ))}
                    </select>
                )}

                {/* Pour le supérieur : sélection de la filière spécifique */}
                {selectedCycle === 'superieur' && selectedCategory && (
                    <select
                        value={selectedTrack}
                        onChange={(e) => setSelectedTrack(e.target.value)}
                        className={SELECT_CLASS}
                    >
                        <option value="">Filière...</option>
                        {getAvailableTracks().map((track) => (
                            <option key={track.value} value={track.value}>
                                {track.label}
                            </option>
                        ))}
                    </select>
                )}

                {/* Récapitulatif visuel */}
                {(selectedCycle || selectedLevel) && (
                    <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 text-sm">
                        <p className="font-medium text-orange-800 mb-1">Récapitulatif :</p>
                        <p className="text-orange-700">
                            {levelsConfig[selectedCycle]?.label}
                            {selectedLevel && ` • ${getAvailableLevels().find(l => l.value === selectedLevel)?.label}`}
                            {selectedTrack && ` • ${getAvailableTracks().find(t => t.value === selectedTrack)?.label || selectedTrack}`}
                            {selectedSpecialities.length > 0 && selectedCycle === 'lycee' && selectedTrack === 'generale' && (
                                <span className="block mt-1 text-xs">
                                    Spécialités : {selectedSpecialities.map(s =>
                                        levelsConfig?.lycee?.specialities?.find(sp => sp.value === s)?.label
                                    ).filter(Boolean).join(', ')}
                                </span>
                            )}
                        </p>
                    </div>
                )}
                </div>
            </div>
        );
    };

    const send = async (kind: "save" | "skip") => {
        if (kind === "save" && selectedCycle) {
            // Parcours commencé : on le veut complet (sinon, laisser vide ou passer)
            if (!selectedLevel) return setMessage("Indique ta classe, ou laisse le parcours vide.");
            if (selectedCycle === "lycee" && selectedLevel !== "2nde" && !selectedTrack) return setMessage("Sélectionne ta filière.");
            if (selectedCycle === "superieur" && (!selectedCategory || !selectedTrack)) return setMessage("Complète ta formation.");
        }
        setMessage("");
        setSaving(kind);
        try {
            await fetch("/api/user/onboarding", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(kind === "skip" ? {} : {
                    ...(profileType ? { profileType } : {}),
                    ...(profileType === "eleve" && selectedCycle && selectedLevel ? {
                        academicProfile: {
                            currentGrade: selectedLevel,
                            cycle: selectedCycle,
                            track: selectedTrack || undefined,
                            specialities: selectedSpecialities.length > 0 ? selectedSpecialities : undefined,
                            options: selectedCategory ? [selectedCategory] : undefined,
                        },
                    } : {}),
                }),
            });
        } catch (error) {
            // Rien de bloquant : le compte existe, l'élève pourra compléter depuis son profil
            console.error("Onboarding :", error);
        }
        onDone();
    };

    return (
        <div className="space-y-4">
            <div>
                <h3 id="profile-type-label" className="font-serif-display text-xl text-gray-900">{title}</h3>
                <p className="mt-0.5 text-sm text-gray-500">Facultatif, ça nous aide à te proposer les bons contenus.</p>
            </div>

            {renderAcademicSelectors()}

            {message && (
                <p role="alert" className="wk-auth-in rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700 ring-1 ring-red-200">{message}</p>
            )}

            <div className="flex gap-2 pt-1">
                <button
                    type="button"
                    onClick={() => send("skip")}
                    disabled={!!saving}
                    className="wk-press h-12 flex-1 rounded-full text-sm font-semibold text-gray-600 ring-1 ring-gray-200 transition-colors hover:bg-gray-50 disabled:opacity-60"
                >
                    {saving === "skip" ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : "Passer"}
                </button>
                <button
                    type="button"
                    onClick={() => send("save")}
                    disabled={!!saving || !profileType}
                    className="wk-btn-ink wk-press flex-[2] justify-center !py-3 disabled:opacity-50 disabled:pointer-events-none"
                >
                    {saving === "save" ? <><Loader2 className="h-4 w-4 animate-spin" /> Enregistrement…</> : "C'est parti"}
                </button>
            </div>
        </div>
    );
}
