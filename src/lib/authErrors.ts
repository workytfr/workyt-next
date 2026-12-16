/**
 * Codes d'échec de connexion renvoyés dans `/?error=…`.
 *
 * Les codes « Discord… » viennent de notre callback signIn (authOptions) ;
 * les autres sont ceux de NextAuth. Sans ce message, l'élève revenait sur
 * l'accueil sans être connecté et sans savoir pourquoi.
 */
const MESSAGES: Record<string, string> = {
    DiscordEmailUnverified:
        "Ton adresse e-mail n'est pas vérifiée sur Discord. Vérifie-la dans Discord (Paramètres › Mon compte), puis réessaie.",
    DiscordNoEmail:
        "Ton compte Discord n'a pas d'adresse e-mail. Ajoutes-en une dans Discord, ou inscris-toi avec ton e-mail.",
    DiscordEmailInvalid:
        "L'adresse e-mail de ton compte Discord n'est pas acceptée. Inscris-toi avec une autre adresse e-mail.",
    DiscordAccountConflict:
        "Un compte Workyt utilise déjà cette adresse e-mail. Connecte-toi avec ton e-mail et ton mot de passe.",
    DiscordUnavailable:
        "La connexion avec Discord est indisponible pour le moment. Utilise ton e-mail, ou réessaie plus tard.",
    OAuthSignin:
        "La connexion avec Discord est indisponible pour le moment. Utilise ton e-mail, ou réessaie plus tard.",
    OAuthCallback:
        "Discord n'a pas pu confirmer ta connexion. Si tu viens de l'app Discord, ouvre Workyt dans ton navigateur et réessaie.",
    Callback:
        "Discord n'a pas pu confirmer ta connexion. Réessaie dans un instant.",
    OAuthAccountNotLinked:
        "Ce compte est déjà relié à une autre méthode de connexion.",
    AccessDenied:
        "La connexion a été refusée. Réessaie, ou connecte-toi avec ton e-mail.",
    Configuration:
        "La connexion est momentanément indisponible. Réessaie dans quelques minutes.",
};

const FALLBACK = "La connexion n'a pas abouti. Réessaie, ou connecte-toi avec ton e-mail.";

/** Message à afficher pour un code d'erreur de connexion (jamais vide). */
export function authErrorMessage(code: string): string {
    return MESSAGES[code] ?? FALLBACK;
}
