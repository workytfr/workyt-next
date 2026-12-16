// src/utils/authOptions.ts
import NextAuth, { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import DiscordProvider from "next-auth/providers/discord";
import bcrypt from "bcryptjs";
import connectDB from "@/lib/mongodb";
import User from "@/models/User";
import jwt from "jsonwebtoken";
import { rateLimit, getIPFromHeaders } from "@/lib/rateLimit";
import { SIGNUP_POINTS } from "@/lib/signupPoints";
import { escapeRegex } from "@/utils/escapeRegex";

// Sans ces deux clés, NextAuth échoue en « OAuthSignin » avant même d'envoyer
// l'élève chez Discord. On n'active alors pas le fournisseur, et on le dit.
const discordConfigured = Boolean(process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET);
if (!discordConfigured) {
    console.error("[auth] DISCORD_CLIENT_ID ou DISCORD_CLIENT_SECRET manquant : connexion Discord désactivée.");
}

/** Redirection vers l'accueil avec un code lu par la fenêtre de connexion (voir authErrors). */
const discordError = (code: string) => `/?error=${code}`;

/** Recherche d'e-mail insensible à la casse : des comptes importés ont des majuscules en base. */
function findUserByEmail(email: string) {
    return User.findOne({ email: { $regex: `^${escapeRegex(email.trim())}$`, $options: "i" } });
}

/**
 * Pseudo dérivé du nom Discord, conforme au modèle User (3 à 20 caractères,
 * [a-z0-9_], ne commence pas par « _ »). Les accents sont convertis au lieu
 * d'être supprimés : « Léa » donnait « la », refusé car trop court.
 */
async function generateDiscordUsername(displayName: string | null | undefined): Promise<string> {
    const base = (displayName ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/\s+/g, "_")
        .replace(/[^a-z0-9_]/g, "")
        .replace(/_+/g, "_")
        .replace(/^_+/, "")
        .substring(0, 15) || "discorduser";

    // Comparaison insensible à la casse, comme le validateur du modèle
    const taken = async (u: string) =>
        Boolean(await User.exists({ username: { $regex: `^${escapeRegex(u)}$`, $options: "i" } }));

    if (base.length >= 3 && !(await taken(base))) return base;
    for (let counter = 1; ; counter++) {
        // « jo » → « jo1 », « j » → « j01 » : toujours au moins 3 caractères
        const candidate = `${base}${String(counter).padStart(Math.max(1, 3 - base.length), "0")}`;
        if (!(await taken(candidate))) return candidate;
    }
}

// Fonction pour générer un JWT
function generateJWT(user: any) {
    return jwt.sign(
        {
            id: user.id || user._id?.toString(),
            email: user.email,
            role: user.role,
            roles: user.roles || [],
            points: user.points,
            badges: user.badges,
            bio: user.bio,
            isAdmin: user.isAdmin,
        },
        process.env.JWT_SECRET!,
        { expiresIn: "15d" }
    );
}

// Configuration NextAuth
export const authOptions: NextAuthOptions = {
    providers: [
        ...(discordConfigured
            ? [
                  DiscordProvider({
                      clientId: process.env.DISCORD_CLIENT_ID!,
                      clientSecret: process.env.DISCORD_CLIENT_SECRET!,
                  }),
              ]
            : []),
        CredentialsProvider({
            name: "Email and Password",
            credentials: {
                email: { label: "Email", type: "text", placeholder: "email@example.com" },
                password: { label: "Password", type: "password" },
            },
            async authorize(credentials, req) {
                const { email, password } = credentials || {};
                // NextAuth accepte un corps JSON : sans ce contrôle, un objet
                // ({"$regex": "^a"}) arriverait tel quel dans le filtre Mongo.
                if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
                    throw new Error("Email and password are required");
                }

                // Rate limit : 10 tentatives / min par IP et 20 / 15 min par email
                const ip = getIPFromHeaders(req?.headers);
                const rlIp = rateLimit(`credentials:${ip}`, 10, 60_000);
                const rlEmail = rateLimit(`credentials-email:${email.trim().toLowerCase()}`, 20, 900_000);
                if (!rlIp.success || !rlEmail.success) {
                    throw new Error("Trop de tentatives, réessaie dans quelques minutes.");
                }

                await connectDB();
                const user = await User.findOne({ email: email.trim() }).select("+password");
                // Même message dans les deux cas : ne pas révéler si l'email existe
                if (!user?.password || !(await bcrypt.compare(password, user.password))) {
                    throw new Error("Identifiants incorrects");
                }

                return {
                    id: user._id.toString(),
                    name: user.name,
                    email: user.email,
                    username: user.username || "",
                    role: user.role,
                    roles: user.roles || [],
                    points: user.points || 0,
                    badges: user.badges || [],
                    bio: user.bio || "",
                    isAdmin: user.isAdmin || false,
                };
            },
        }),
    ],
    callbacks: {
        async signIn({ user, account, profile }) {
            // Si c'est une connexion Discord
            if (account?.provider === "discord") {
                const discordId = account.providerAccountId;
                const email = user.email?.trim().toLowerCase() || null;
                try {
                    await connectDB();

                    // Un email non vérifié côté Discord ne prouve pas que la
                    // personne le possède : on ne s'en sert ni pour rattacher un
                    // compte existant ni pour en créer un.
                    const discordEmailVerified = (profile as { verified?: boolean } | undefined)?.verified === true;

                    // 1. Compte déjà relié à ce Discord : rien à faire
                    if (await User.exists({ discordId })) return true;

                    if (!email) {
                        console.warn(`[auth] Discord ${discordId} refusé : aucun e-mail sur le compte Discord`);
                        return discordError("DiscordNoEmail");
                    }
                    if (!discordEmailVerified) {
                        console.warn(`[auth] Discord ${discordId} refusé : e-mail non vérifié chez Discord`);
                        return discordError("DiscordEmailUnverified");
                    }

                    // 2. Compte existant avec le même e-mail : on le relie.
                    // updateOne et pas save() : save() revalide tout le document,
                    // et les anciens pseudos (majuscules, points…) faisaient
                    // échouer la liaison alors qu'on ne touche qu'au discordId.
                    const existingUser = await findUserByEmail(email).select("_id");
                    if (existingUser) {
                        await User.updateOne({ _id: existingUser._id }, { $set: { discordId } });
                        return true;
                    }

                    // 3. Nouveau compte
                    const username = await generateDiscordUsername(user.name);
                    // Le nom Discord peut faire 1 caractère ou plus de 50 : le modèle exige 2 à 50
                    const rawName = user.name?.trim() ?? "";
                    const name = rawName.length >= 2 ? rawName.slice(0, 50) : username;

                    await new User({
                        name,
                        email,
                        username,
                        discordId,
                        role: 'Apprenti',
                        points: SIGNUP_POINTS, // même bonus de bienvenue qu'une inscription par e-mail
                        badges: [],
                        bio: '',
                        isAdmin: false,
                        verified: true, // Les comptes Discord sont considérés comme vérifiés
                    }).save();

                    return true;
                } catch (error: any) {
                    // Raison précise dans les logs (champ fautif, doublon…) pour le diagnostic
                    const reason =
                        error?.name === "ValidationError"
                            ? `validation:${Object.keys(error.errors ?? {}).join(",")}`
                            : error?.code === 11000
                              ? `doublon:${Object.keys(error.keyPattern ?? {}).join(",")}`
                              : error?.message;
                    console.error(`[auth] Échec connexion Discord ${discordId} (${reason})`, error);

                    if (error?.code === 11000) return discordError("DiscordAccountConflict");
                    if (error?.name === "ValidationError" && error.errors?.email) return discordError("DiscordEmailInvalid");
                    return discordError("DiscordUnavailable");
                }
            }

            // Pour les autres providers, autoriser la connexion
            return true;
        },
        async jwt({ token, user, account, trigger }) {
            // update() côté client (après modification du profil) : on relit le nom en base
            if (trigger === "update" && token.id) {
                await connectDB();
                const fresh = await User.findById(token.id).select("username").lean<{ username: string }>();
                if (fresh) token.username = fresh.username;
                return token;
            }
            if (user) {
                token.id = user.id;
                token.username = user.username;
                token.email = user.email;
                token.role = user.role;
                token.roles = user.roles || [];
                token.points = user.points;
                token.accessToken = generateJWT(user);

                // Si c'est une connexion Discord, récupérer les données utilisateur depuis la DB
                if (account?.provider === "discord") {
                    await connectDB();
                    // discordId d'abord : c'est l'identité prouvée par Discord
                    const dbUser =
                        (await User.findOne({ discordId: account.providerAccountId })) ||
                        (user.email ? await findUserByEmail(user.email) : null);

                    if (dbUser) {
                        token.id = dbUser._id.toString();
                        token.username = dbUser.username;
                        token.role = dbUser.role;
                        token.roles = dbUser.roles || [];
                        token.points = dbUser.points;
                        token.badges = dbUser.badges;
                        token.bio = dbUser.bio;
                        token.isAdmin = dbUser.isAdmin;
                        token.accessToken = generateJWT(dbUser);
                    }
                }
            } else if (token.id) {
                // Rôles relus en base toutes les 5 min : sans ça, un admin rétrogradé
                // (ou un compte supprimé) gardait ses droits tant que sa session vivait.
                const now = Date.now();
                if (!token.rolesCheckedAt || now - (token.rolesCheckedAt as number) > 5 * 60_000) {
                    await connectDB();
                    const fresh = await User.findById(token.id)
                        .select("role roles isAdmin")
                        .lean<{ role: string; roles?: string[]; isAdmin?: boolean }>();
                    const changed = !fresh
                        || fresh.role !== token.role
                        || JSON.stringify(fresh.roles || []) !== JSON.stringify(token.roles || [])
                        || !!fresh.isAdmin !== !!token.isAdmin;
                    token.role = fresh?.role ?? "Apprenti";
                    token.roles = fresh ? fresh.roles || [] : [];
                    token.isAdmin = fresh?.isAdmin ?? false;
                    token.rolesCheckedAt = now;
                    // Le JWT Bearer embarque aussi les rôles : on le réémet
                    if (changed) token.accessToken = undefined;
                }
            }
            if (!user && token.id) {
                // Vérifier si le JWT custom est expiré ou proche de l'expiration et le régénérer
                try {
                    const decoded: any = jwt.verify(token.accessToken as string, process.env.JWT_SECRET!);
                    // Régénérer si le token expire dans moins de 2 jours
                    const twoDaysInSeconds = 2 * 24 * 60 * 60;
                    if (decoded.exp && decoded.exp - Math.floor(Date.now() / 1000) < twoDaysInSeconds) {
                        token.accessToken = generateJWT({
                            id: token.id,
                            email: token.email,
                            role: token.role,
                            roles: token.roles,
                            points: token.points,
                            badges: token.badges,
                            bio: token.bio,
                            isAdmin: token.isAdmin,
                        });
                    }
                } catch {
                    // Token expiré ou invalide, le régénérer
                    token.accessToken = generateJWT({
                        id: token.id,
                        email: token.email,
                        role: token.role,
                        roles: token.roles,
                        points: token.points,
                        badges: token.badges,
                        bio: token.bio,
                        isAdmin: token.isAdmin,
                    });
                }
            }
            return token;
        },
        async session({ session, token }) {
            session.user = {
                id: token.id as string,
                username: token.username as string,
                email: token.email as string,
                role: token.role as string,
                roles: (token.roles as string[]) || [],
                points: token.points as number || 0,
                badges: token.badges as any[] || [],
                bio: token.bio as string || "",
                isAdmin: token.isAdmin as boolean || false,
            };
            session.accessToken = token.accessToken as string;
            return session;
        },
    },
    pages: {
        signIn: "/",
        // Les échecs reviennent sur l'accueil (/?error=…) : la navbar rouvre la
        // fenêtre de connexion avec un message, au lieu de la page brute de NextAuth.
        error: "/",
    },
    secret: process.env.NEXTAUTH_SECRET,
    session: {
        strategy: "jwt",
    },
    jwt: {
        secret: process.env.NEXTAUTH_SECRET,
    },
};