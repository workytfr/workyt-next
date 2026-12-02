import React, { useState } from 'react';
import PrivacyPolicyModal from './PrivacyPolicyModal';

interface PrivacyConsentProps {
    onConsentChange: (hasConsented: boolean) => void;
    required?: boolean;
    /** Affiche l'erreur seulement après une tentative d'envoi, pas avant que l'élève ait rien fait. */
    showError?: boolean;
}

const PrivacyConsent: React.FC<PrivacyConsentProps> = ({ onConsentChange, required = true, showError = false }) => {
    const [hasConsented, setHasConsented] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [showSummary, setShowSummary] = useState(false);

    const handleConsentChange = (checked: boolean) => {
        setHasConsented(checked);
        onConsentChange(checked);
    };

    const handleAcceptPolicy = () => {
        setHasConsented(true);
        onConsentChange(true);
        setShowModal(false);
    };

    const handleDeclinePolicy = () => {
        setHasConsented(false);
        onConsentChange(false);
        setShowModal(false);
    };

    const hasError = showError && required && !hasConsented;

    return (
        <>
            <div className="space-y-2">
                <div
                    className={`flex items-start gap-3 rounded-xl p-3 transition-colors ${
                        hasError ? "bg-red-50 ring-1 ring-red-200" : "bg-[var(--wk-paper)] ring-1 ring-black/5"
                    }`}
                >
                    <input
                        type="checkbox"
                        id="privacy-consent"
                        checked={hasConsented}
                        onChange={(e) => handleConsentChange(e.target.checked)}
                        aria-invalid={hasError}
                        aria-describedby={hasError ? "privacy-consent-error" : undefined}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 accent-orange-500 focus:ring-2 focus:ring-orange-500/30"
                    />
                    <label htmlFor="privacy-consent" className="text-sm leading-relaxed text-gray-700">
                        J&apos;accepte la{' '}
                        <button
                            type="button"
                            onClick={() => setShowModal(true)}
                            className="font-medium text-orange-600 underline underline-offset-2 hover:text-orange-700"
                        >
                            politique de confidentialité
                        </button>{' '}
                        de Workyt.{' '}
                        <button
                            type="button"
                            onClick={() => setShowSummary((v) => !v)}
                            aria-expanded={showSummary}
                            className="text-xs text-gray-500 underline underline-offset-2 hover:text-gray-700"
                        >
                            {showSummary ? "Masquer le résumé" : "En bref"}
                        </button>
                    </label>
                </div>

                {hasError && (
                    <p id="privacy-consent-error" className="wk-auth-in text-xs text-red-600" role="alert">
                        Coche la case pour accepter la politique de confidentialité.
                    </p>
                )}

                {showSummary && (
                    <p className="wk-auth-in rounded-lg bg-gray-50 p-3 text-xs leading-relaxed text-gray-500">
                        Workyt collecte tes données pour créer ton compte, personnaliser ton apprentissage,
                        gérer les badges et améliorer le site. Tes contributions sont visibles par la communauté.
                        Tu peux modifier ou supprimer tes données à tout moment.
                    </p>
                )}
            </div>

            <PrivacyPolicyModal
                isOpen={showModal}
                onAccept={handleAcceptPolicy}
                onDecline={handleDeclinePolicy}
            />
        </>
    );
};

export default PrivacyConsent;
