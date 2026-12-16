"use client";

import { useState, useEffect, useRef, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { signIn, getProviders } from "next-auth/react";
import { authErrorMessage } from "@/lib/authErrors";
import { FaDiscord } from "react-icons/fa";
import { Eye, EyeOff, Loader2, ArrowLeft, ArrowRight } from "lucide-react";
import PrivacyConsent from "./PrivacyConsent";
import Foxy from "@/components/foxy/Foxy";
import OnboardingStep from "./OnboardingStep";

import { SIGNUP_POINTS } from "@/lib/signupPoints";

const INPUT_CLASS = "h-11 rounded-xl bg-white focus-visible:ring-2 focus-visible:ring-orange-500/25 focus-visible:border-orange-500";

type Mode = "login" | "register" | "forgot";
type Notice = { kind: "error" | "success"; text: string } | null;

function Field({ label, htmlFor, aside, hint, error, children }: {
    label: string;
    htmlFor: string;
    aside?: ReactNode;
    hint?: ReactNode;
    error?: string;
    children: ReactNode;
}) {
    return (
        <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
                <label htmlFor={htmlFor} className="text-sm font-medium text-gray-800">{label}</label>
                {aside}
            </div>
            {children}
            {error ? (
                <p className="text-xs text-red-600" role="alert">{error}</p>
            ) : hint ? (
                <div className="text-xs text-gray-500">{hint}</div>
            ) : null}
        </div>
    );
}

function PasswordInput({ id, value, onChange, autoComplete, disabled, minLength }: {
    id: string;
    value: string;
    onChange: (v: string) => void;
    autoComplete: string;
    disabled?: boolean;
    minLength?: number;
}) {
    const [visible, setVisible] = useState(false);
    return (
        <div className="relative">
            <Input
                id={id}
                type={visible ? "text" : "password"}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                autoComplete={autoComplete}
                required
                minLength={minLength}
                disabled={disabled}
                className={`${INPUT_CLASS} pr-11`}
            />
            <button
                type="button"
                onClick={() => setVisible((v) => !v)}
                className="absolute right-1 top-1/2 -translate-y-1/2 grid size-9 place-items-center rounded-lg text-gray-500 hover:text-gray-800"
                aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                aria-pressed={visible}
            >
                {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
        </div>
    );
}

/** Compteur qui monte de 0 à `to`, en décélérant (vu une seule fois : on peut se le permettre). */
function useCountUp(to: number, duration = 900, delay = 250) {
    const [reduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const [value, setValue] = useState(reduced ? to : 0);
    useEffect(() => {
        if (reduced) return;
        let raf = 0;
        const start = performance.now() + delay;
        const tick = (now: number) => {
            const t = Math.min(1, Math.max(0, (now - start) / duration));
            setValue(Math.round(to * (1 - Math.pow(1 - t, 3))));
            if (t < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [to, duration, delay, reduced]);
    return value;
}

const COINS = [
    { dx: "-70px", dy: "-60px", rot: "-30deg", delay: 250 },
    { dx: "64px", dy: "-72px", rot: "25deg", delay: 320 },
    { dx: "-88px", dy: "8px", rot: "-15deg", delay: 380 },
    { dx: "86px", dy: "-4px", rot: "35deg", delay: 290 },
    { dx: "-30px", dy: "-90px", rot: "10deg", delay: 420 },
    { dx: "34px", dy: "-94px", rot: "-20deg", delay: 350 },
];

type SignupStatus = "pending" | "ok" | "failed";

/**
 * Écran de bienvenue (+20 points). Une fois l'élève connecté, l'étape 2
 * (`children`, « Dis-nous qui tu es ») s'affiche dessous à la place du bouton.
 */
function SignupReward({ name, status, onRetryLogin, children }: {
    name: string;
    status: SignupStatus;
    onRetryLogin: () => void;
    children?: ReactNode;
}) {
    const points = useCountUp(SIGNUP_POINTS);
    const ctaRef = useRef<HTMLButtonElement>(null);
    useEffect(() => { if (status === "failed") ctaRef.current?.focus(); }, [status]);

    return (
        <div className="flex flex-col items-center text-center py-2" aria-live="polite">
            <div className="relative grid place-items-center">
                <Foxy pose="points" size={104} eager className="wk-reward-pop" />
                <span className="wk-reward-ring pointer-events-none absolute inset-0 m-auto size-28 rounded-full border-4 border-orange-300" />
                {COINS.map((c, i) => (
                    // eslint-disable-next-line @next/next/no-img-element -- petit SVG décoratif
                    <img
                        key={i}
                        src="/badge/coin.svg"
                        alt=""
                        width={22}
                        height={22}
                        className="wk-coin-fly pointer-events-none absolute left-1/2 top-1/2 -ml-[11px] -mt-[11px]"
                        style={{ "--dx": c.dx, "--dy": c.dy, "--rot": c.rot, animationDelay: `${c.delay}ms` } as React.CSSProperties}
                    />
                ))}
            </div>

            <h3 className="mt-3 font-serif-display text-2xl text-gray-900">
                Bienvenue{name.trim() ? `, ${name.trim()}` : ""} !
            </h3>
            <p className="mt-1 text-sm text-gray-600">Ton compte est prêt. Voici de quoi bien démarrer :</p>

            <div
                className="wk-reward-pop mt-4 inline-flex items-center gap-2 rounded-full bg-orange-50 px-5 py-2.5 ring-1 ring-orange-200"
                style={{ animationDelay: "150ms" }}
            >
                {/* eslint-disable-next-line @next/next/no-img-element -- petit SVG décoratif */}
                <img src="/badge/coin.svg" alt="" width={26} height={26} />
                <span className="font-serif-display text-3xl tabular-nums text-orange-600">+{points}</span>
                <span className="text-sm font-semibold text-orange-700">points</span>
            </div>
            <p className="mt-3 max-w-xs text-xs text-gray-500">
                Les points s&apos;utilisent sur le forum pour poser tes questions. Tu en gagnes en aidant les autres.
            </p>

            {status === "ok" ? (
                <div className="mt-5 w-full border-t border-gray-100 pt-5 text-left">{children}</div>
            ) : (
                <button
                    ref={ctaRef}
                    type="button"
                    onClick={onRetryLogin}
                    disabled={status === "pending"}
                    className="wk-btn-ink wk-press mt-5 w-full justify-center !py-3 disabled:opacity-60"
                >
                    {status === "pending"
                        ? <><Loader2 className="h-4 w-4 animate-spin" /> Connexion…</>
                        : <>Me connecter <ArrowRight className="h-4 w-4" /></>}
                </button>
            )}
        </div>
    );
}

// Fonction pour normaliser le username côté client
function normalizeUsername(username: string): string {
    return username
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '')
        .replace(/[^a-z0-9_]/g, '')
        .substring(0, 20);
}

// Fonction pour valider le username
function validateUsername(username: string): { isValid: boolean; error?: string } {
    if (!username || username.length === 0) {
        return { isValid: false, error: "Le nom d'utilisateur est requis" };
    }

    if (username.length < 3) {
        return { isValid: false, error: "Au moins 3 caractères requis" };
    }

    if (username.length > 20) {
        return { isValid: false, error: "Maximum 20 caractères" };
    }

    const validPattern = /^[a-zA-Z0-9][a-z0-9_]*$/;
    if (!validPattern.test(username)) {
        return { isValid: false, error: "Seules les lettres, chiffres et _ sont autorisés (première lettre peut être majuscule)" };
    }

    if (username.startsWith('_')) {
        return { isValid: false, error: "Ne peut pas commencer par un underscore" };
    }

    return { isValid: true };
}

export default function AuthPage({ initialError }: { initialError?: string | null } = {}) {
    const [mode, setMode] = useState<Mode>("login");
    // Échec d'une connexion Discord (retour sur /?error=…) : affiché au-dessus du bouton concerné
    const [providerError, setProviderError] = useState<string | null>(
        initialError ? authErrorMessage(initialError) : null
    );
    // Bouton masqué seulement si le serveur confirme que Discord n'est pas configuré :
    // affiché par défaut pour ne pas le faire apparaître après coup.
    const [discordEnabled, setDiscordEnabled] = useState(true);
    const [isLoading, setIsLoading] = useState(false);
    const [name, setName] = useState("");
    const [username, setUsername] = useState("");
    // Tant que l'élève n'a pas touché au pseudo, on le déduit du prénom (champ où l'on bloque le plus)
    const [usernameTouched, setUsernameTouched] = useState(false);
    const [normalizedUsername, setNormalizedUsername] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [notice, setNotice] = useState<Notice>(null);
    const setMessage = (text: string, kind: "error" | "success" = "error") =>
        setNotice(text ? { kind, text } : null);
    const [usernameError, setUsernameError] = useState("");
    const [usernameSuggestions, setUsernameSuggestions] = useState<string[]>([]);
    const [hasAcceptedPrivacyPolicy, setHasAcceptedPrivacyPolicy] = useState(false);
    const [showPrivacyError, setShowPrivacyError] = useState(false);
    // Inscription réussie : on affiche l'écran des points pendant la connexion automatique
    const [registered, setRegistered] = useState<{ status: SignupStatus } | null>(null);

    const isRegister = mode === "register";
    const switchMode = (next: Mode) => {
        setMode(next);
        setNotice(null);
        setUsernameSuggestions([]);
        setShowPrivacyError(false);
    };

    // Normalisation en temps réel du username
    useEffect(() => {
        if (username) {
            const normalized = normalizeUsername(username);
            setNormalizedUsername(normalized);

            const validation = validateUsername(normalized);
            if (!validation.isValid) {
                setUsernameError(validation.error || "");
            } else {
                setUsernameError("");
            }
        } else {
            setNormalizedUsername("");
            setUsernameError("");
        }
        setUsernameSuggestions([]); // Reset suggestions quand l'utilisateur tape
    }, [username]);

    const handleUsernameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setUsername(value);
        setUsernameTouched(true);
    };

    const handleSuggestionClick = (suggestion: string) => {
        setUsername(suggestion);
        setUsernameSuggestions([]);
        setMessage("");
    };

    const handlePrivacyConsent = (hasConsented: boolean) => {
        setHasAcceptedPrivacyPolicy(hasConsented);
        if (hasConsented) setShowPrivacyError(false);
    };

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault();

        // Validation finale côté client
        const validation = validateUsername(normalizedUsername);
        if (!validation.isValid) {
            setUsernameError(validation.error || "");
            document.getElementById("username")?.focus();
            return;
        }

        if (!hasAcceptedPrivacyPolicy) {
            setShowPrivacyError(true);
            document.getElementById("privacy-consent")?.focus();
            return;
        }

        setIsLoading(true);
        setNotice(null);
        setUsernameSuggestions([]);

        try {
            const res = await fetch("/api/auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name,
                    username: normalizedUsername,
                    email,
                    password,
                    hasAcceptedPrivacyPolicy,
                    // Profil et parcours scolaire : demandés à l'étape suivante, une fois le compte créé
                }),
            });

            const data = await res.json().catch(() => ({}));

            if (!res.ok) {
                setMessage(data.message || "L'inscription a échoué.");
                if (data.suggestions && data.suggestions.length > 0) {
                    setUsernameSuggestions(data.suggestions);
                }
                setIsLoading(false);
                return;
            }

            // Compte créé : on montre les points pendant qu'on connecte l'élève en arrière-plan
            setRegistered({ status: "pending" });
            try {
                const login = await signIn("credentials", { email, password, redirect: false });
                setRegistered({ status: login?.ok ? "ok" : "failed" });
            } catch {
                setRegistered({ status: "failed" });
            }
            setIsLoading(false);
        } catch (error) {
            console.error("Erreur lors de l'inscription:", error);
            setMessage("Impossible de joindre le serveur. Vérifie ta connexion et réessaie.");
            setIsLoading(false);
        }
    };

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setNotice(null);

        try {
            const result = await signIn("credentials", {
                email,
                password,
                redirect: false
            });

            if (result?.ok) {
                setMessage("Connexion réussie, à tout de suite…", "success");
                // Pas d'attente artificielle : on recharge tout de suite
                window.location.reload();
                return;
            }
            setMessage("E-mail ou mot de passe incorrect.");
        } catch (error) {
            console.error("Erreur lors de la connexion:", error);
            setMessage("Impossible de joindre le serveur. Vérifie ta connexion et réessaie.");
        }
        setIsLoading(false);
    };

    const handleForgotPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isLoading) return;

        setIsLoading(true);
        setNotice(null);

        try {
            const res = await fetch("/api/auth/reset", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email }),
            });
            const data = await res.json().catch(() => ({}));

            if (res.ok) {
                setMessage(data.message || "Un e-mail de réinitialisation a été envoyé.", "success");
            } else {
                setMessage(data.error || "Une erreur est survenue.");
            }
        } catch (error) {
            console.error(error);
            setMessage("Impossible de joindre le serveur. Vérifie ta connexion et réessaie.");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        let alive = true;
        getProviders()
            .then((providers) => {
                if (alive && providers && !providers.discord) setDiscordEnabled(false);
            })
            .catch(() => {});
        return () => { alive = false; };
    }, []);

    const handleDiscordSignIn = async () => {
        setProviderError(null);
        setIsLoading(true);
        await signIn("discord", { callbackUrl: "/" });
    };

    if (registered) {
        return (
            <div className="px-1 pb-1 sm:px-2 bg-white text-black">
                <SignupReward
                    name={name}
                    status={registered.status}
                    onRetryLogin={() => {
                        // Connexion auto ratée (rare) : formulaire de connexion, e-mail déjà rempli
                        setRegistered(null);
                        switchMode("login");
                    }}
                >
                    {/* Étape 2 : facultative, le compte existe déjà */}
                    <OnboardingStep onDone={() => window.location.reload()} />
                </SignupReward>
            </div>
        );
    }

    const renderNotice = (n: NonNullable<Notice>) => (
        <p
            role={n.kind === "error" ? "alert" : "status"}
            className={`wk-auth-in rounded-xl px-3 py-2.5 text-sm ${
                n.kind === "success"
                    ? "bg-green-50 text-green-800 ring-1 ring-green-200"
                    : "bg-red-50 text-red-700 ring-1 ring-red-200"
            }`}
        >
            {n.text}
        </p>
    );
    const noticeEl = notice && renderNotice(notice);

    const submitLabel = (idle: string, busy: string) =>
        isLoading ? <><Loader2 className="h-4 w-4 animate-spin" /> {busy}</> : idle;

    const SUBMIT_CLASS = "wk-btn-ink wk-press w-full justify-center !py-3 disabled:opacity-60 disabled:pointer-events-none";

    const emailField = (
        <Field label="E-mail" htmlFor="email">
            <Input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={isLoading}
                className={INPUT_CLASS}
            />
        </Field>
    );

    return (
        <div className="px-1 pb-1 sm:px-2 flex flex-col gap-5 bg-white text-black">
            <div className="flex flex-col items-center gap-1 text-center">
                {/* Foxy accueille : coucou à l'arrivée, il réfléchit avec toi pour un mot de passe oublié */}
                <Foxy pose={mode === "forgot" ? "reflechit" : "bonjour"} size={84} eager />
                <h2 className="font-serif-display text-2xl text-gray-900">
                    {mode === "login" && "Content de te revoir"}
                    {mode === "register" && "Rejoins Workyt"}
                    {mode === "forgot" && "Mot de passe oublié"}
                </h2>
                <p className="text-sm text-gray-500">
                    {mode === "login" && "Connecte-toi pour retrouver tes cours et ta progression."}
                    {mode === "register" && <>C&apos;est gratuit, et tu reçois <strong className="text-orange-600">{SIGNUP_POINTS} points</strong> pour démarrer.</>}
                    {mode === "forgot" && "On t'envoie un lien pour en choisir un nouveau."}
                </p>
            </div>

            {mode !== "forgot" && (
                <div role="tablist" aria-label="Connexion ou inscription" className="relative grid grid-cols-2 rounded-full bg-[var(--wk-paper-2)] p-1">
                    <span
                        aria-hidden
                        className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-white shadow-sm ring-1 ring-black/5"
                        style={{ transform: isRegister ? "translateX(100%)" : "translateX(0)", transition: "transform 200ms var(--wk-ease-out)" }}
                    />
                    {([["login", "Connexion"], ["register", "Inscription"]] as const).map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            role="tab"
                            aria-selected={mode === key}
                            onClick={() => switchMode(key)}
                            className={`relative z-10 h-9 rounded-full text-sm font-semibold transition-colors ${
                                mode === key ? "text-gray-900" : "text-gray-500 hover:text-gray-800"
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            )}

            {mode !== "forgot" && providerError && renderNotice({ kind: "error", text: providerError })}

            {mode !== "forgot" && discordEnabled && (
                <>
                    <button
                        type="button"
                        onClick={handleDiscordSignIn}
                        disabled={isLoading}
                        className="wk-press flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#5865F2] text-sm font-semibold text-white hover:bg-[#4752C4] transition-colors disabled:opacity-60"
                    >
                        <FaDiscord className="h-5 w-5" />
                        {isRegister ? "S'inscrire avec Discord" : "Continuer avec Discord"}
                    </button>
                    <div className="flex items-center gap-3 text-xs text-gray-400">
                        <span className="h-px flex-1 bg-gray-200" />
                        ou avec ton e-mail
                        <span className="h-px flex-1 bg-gray-200" />
                    </div>
                </>
            )}

            <div key={mode} className="wk-auth-in">
                {mode === "forgot" ? (
                    <form onSubmit={handleForgotPassword} className="flex flex-col gap-4">
                        {emailField}
                        {noticeEl}
                        <button type="submit" disabled={isLoading} className={SUBMIT_CLASS}>
                            {submitLabel("Envoyer le lien", "Envoi en cours…")}
                        </button>
                        <button
                            type="button"
                            className="mx-auto inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800"
                            onClick={() => switchMode("login")}
                            disabled={isLoading}
                        >
                            <ArrowLeft className="h-4 w-4" /> Retour à la connexion
                        </button>
                    </form>
                ) : isRegister ? (
                    <form onSubmit={handleRegister} className="flex flex-col gap-4">
                        <Field label="Prénom" htmlFor="name">
                            <Input
                                id="name"
                                type="text"
                                autoComplete="given-name"
                                value={name}
                                onChange={(e) => {
                                    setName(e.target.value);
                                    if (!usernameTouched) setUsername(normalizeUsername(e.target.value));
                                }}
                                required
                                disabled={isLoading}
                                className={INPUT_CLASS}
                            />
                        </Field>

                        <Field
                            label="Nom d'utilisateur"
                            htmlFor="username"
                            error={usernameError}
                            hint={username && normalizedUsername !== username
                                ? <>Sera enregistré comme <span className="font-mono rounded bg-gray-100 px-1">{normalizedUsername}</span></>
                                : "Visible par la communauté. Lettres, chiffres et _."}
                        >
                            <Input
                                id="username"
                                type="text"
                                autoComplete="username"
                                autoCapitalize="none"
                                spellCheck={false}
                                value={username}
                                onChange={handleUsernameChange}
                                required
                                disabled={isLoading}
                                aria-invalid={!!usernameError}
                                className={`${INPUT_CLASS} ${usernameError ? "border-red-400 focus-visible:border-red-500 focus-visible:ring-red-500/20" : ""}`}
                            />
                        </Field>

                        {usernameSuggestions.length > 0 && (
                            <div className="wk-auth-in -mt-2 flex flex-wrap items-center gap-2">
                                <span className="text-xs text-gray-500">Libres :</span>
                                {usernameSuggestions.map((suggestion) => (
                                    <button
                                        key={suggestion}
                                        type="button"
                                        onClick={() => handleSuggestionClick(suggestion)}
                                        className="wk-press rounded-full bg-orange-50 px-2.5 py-1 font-mono text-xs text-orange-700 ring-1 ring-orange-200 hover:bg-orange-100"
                                    >
                                        {suggestion}
                                    </button>
                                ))}
                            </div>
                        )}

                        {emailField}

                        <Field
                            label="Mot de passe"
                            htmlFor="password"
                            hint={password.length > 0 && password.length < 6
                                ? `Encore ${6 - password.length} caractère${6 - password.length > 1 ? "s" : ""}`
                                : "6 caractères minimum"}
                        >
                            <PasswordInput
                                id="password"
                                value={password}
                                onChange={setPassword}
                                autoComplete="new-password"
                                minLength={6}
                                disabled={isLoading}
                            />
                        </Field>

                        <PrivacyConsent
                            onConsentChange={handlePrivacyConsent}
                            required={true}
                            showError={showPrivacyError}
                        />

                        {noticeEl}

                        <button
                            type="submit"
                            disabled={isLoading || !!usernameError}
                            className={SUBMIT_CLASS}
                        >
                            {submitLabel("Créer mon compte", "Création du compte…")}
                        </button>
                    </form>
                ) : (
                    <form onSubmit={handleLogin} className="flex flex-col gap-4">
                        {emailField}
                        <Field
                            label="Mot de passe"
                            htmlFor="password"
                            aside={
                                <button
                                    type="button"
                                    className="text-xs font-medium text-orange-600 hover:text-orange-700"
                                    onClick={() => switchMode("forgot")}
                                    disabled={isLoading}
                                >
                                    Mot de passe oublié ?
                                </button>
                            }
                        >
                            <PasswordInput
                                id="password"
                                value={password}
                                onChange={setPassword}
                                autoComplete="current-password"
                                disabled={isLoading}
                            />
                        </Field>
                        {noticeEl}
                        <button type="submit" disabled={isLoading} className={SUBMIT_CLASS}>
                            {submitLabel("Se connecter", "Connexion…")}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
}
