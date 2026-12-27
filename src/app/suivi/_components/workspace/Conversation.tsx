"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    Send,
    ImagePlus,
    X,
    Target,
    CheckCircle2,
    AlertTriangle,
    ShieldCheck,
    ExternalLink,
    CalendarDays,
    Info,
    Pin,
    PinOff,
    CircleHelp,
    Blocks,
    ChevronDown,
    Paperclip,
    FileText,
    Download,
    PenTool,
    ArrowDown,
} from "lucide-react";
import { FlammeIcon } from "@/components/ui/WkIcons";
import { ALLOWED_ATTACHMENT_TYPES, MAX_ATTACHMENT_BYTES, MAX_CONFUSED_LENGTH, MAX_MESSAGE_LENGTH, MOOD_LABELS } from "@/lib/mentorship/config";
import { checkForContactDetails } from "@/lib/mentorship/contactFilter";
import { previewText } from "@/lib/mentorship/plainText";
import {
    api,
    ApiError,
    formatDate,
    formatTime,
    type Assignment,
    type Message,
    type MentorshipDetail,
    type Mood,
} from "../../_lib/client";
import { KindBadge, KIND_META, Initial, Spinner } from "../ui";
import type { TypingUser } from "@/hooks/useThreadRealtime";
import AvatarDisplay from "@/components/ui/AvatarDisplay";
import MessageText from "../MessageText";
import { BlockCard, blockDef } from "../blocks";
import FormatToolbar, { toolbarButton } from "../editor/FormatToolbar";
import MathPanel from "../editor/MathPanel";
import ImageViewer from "../ImageViewer";
import BoardComposerModal from "./BoardComposerModal";
import type { BoardDoc } from "@/components/whiteboard/types";
import BlockComposer from "../editor/BlockComposer";
import QuickReplies from "../editor/QuickReplies";
import { hasFormatting, useMarkdownField } from "../editor/useMarkdownField";

interface Props {
    detail: MentorshipDetail;
    messages: Message[];
    myId: string;
    typingUsers: TypingUser[];
    startTyping: (words?: number) => void;
    stopTyping: () => void;
    onSent: () => void;
}

const MOOD_STYLE: Record<Mood, string> = {
    bien: "bg-emerald-50 text-emerald-700 border-emerald-200",
    moyen: "bg-amber-50 text-amber-700 border-amber-200",
    bloque: "bg-rose-50 text-rose-700 border-rose-200",
};

/** Titre lisible d'un bloc : « Définition « Nombre premier » » */
function blockName(m?: Message) {
    if (!m) return "un bloc retiré";
    const label = blockDef(m.meta?.blockType).label;
    return m.meta?.blockTitle ? `${label} « ${previewText(m.meta.blockTitle, 60)} »` : label;
}

/** Amène un message à l'écran et le fait briller un instant */
function jumpTo(id: string) {
    const el = document.getElementById(`msg-${id}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("wk-msg-flash");
    setTimeout(() => el.classList.remove("wk-msg-flash"), 1600);
}

export default function Conversation({ detail, messages, myId, typingUsers, startTyping, stopTyping, onSent }: Props) {
    const scrollRef = useRef<HTMLDivElement>(null);
    const stickToBottom = useRef(true);
    const [pinError, setPinError] = useState<string | null>(null);
    // On relit plus haut : bouton pour revenir aux derniers messages
    const [awayFromBottom, setAwayFromBottom] = useState(false);
    const [unseen, setUnseen] = useState(0);
    const lastCount = useRef(messages.length);

    // Reste collé en bas quand un message arrive, sauf si on est en train de relire plus haut
    useEffect(() => {
        const el = scrollRef.current;
        const added = messages.length - lastCount.current;
        lastCount.current = messages.length;
        if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
        else if (added > 0) setUnseen((n) => n + added);
    }, [messages.length, typingUsers.length]);

    const onScroll = () => {
        const el = scrollRef.current;
        if (!el) return;
        stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
        setAwayFromBottom(!stickToBottom.current);
        if (stickToBottom.current) setUnseen(0);
    };

    const contentRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const el = scrollRef.current;
        const content = contentRef.current;
        if (!el || !content) return;
        const ro = new ResizeObserver(() => {
            if (stickToBottom.current) el.scrollTop = el.scrollHeight;
        });
        ro.observe(content);
        // La zone elle-même change de taille (plein écran, clavier du téléphone)
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const toBottom = () => {
        const el = scrollRef.current;
        if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
        setUnseen(0);
    };

    const assignments = new Map((detail.assignments || []).map((a) => [a.id, a]));
    const isStudent = detail.viewer === "student";
    const otherReadAt = isStudent ? detail.lastReadAt?.mentor : detail.lastReadAt?.student;
    const myLast = [...messages].reverse().find((m) => m.author?.id === myId && m.status === "visible");
    const openCheckinId =
        detail.checkin?.askedAt && !detail.checkin.answeredAt
            ? [...messages].reverse().find((m) => m.kind === "checkin")?.id
            : undefined;

    const byId = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages]);
    // Blocs que l'élève a déjà signalés comme « pas compris »
    const confusedBlocks = useMemo(
        () => new Set(messages.filter((m) => m.kind === "confused" && m.meta?.replyTo).map((m) => m.meta!.replyTo!)),
        [messages]
    );
    const pinnedIds = detail.pinnedMessageIds || [];
    const pinned = pinnedIds.map((id) => byId.get(id)).filter((m): m is Message => !!m);
    const isOpen = detail.status === "active" || detail.status === "paused";

    const togglePin = async (m: Message) => {
        setPinError(null);
        try {
            await api(`/api/suivi/${detail.id}`, { method: "PATCH", json: { action: "pin", messageId: m.id, pinned: !pinnedIds.includes(m.id) } });
            onSent();
        } catch (err) {
            setPinError(err instanceof ApiError ? err.message : "Action impossible.");
        }
    };

    const dayOf = (iso: string) => formatDate(iso, { weekday: "long", day: "numeric", month: "long" });

    return (
        <div className="flex h-full min-h-0 flex-col">
            <style jsx global>{`
                .wk-msg-flash {
                    animation: wk-msg-flash 1.6s ease;
                    border-radius: 20px;
                }
                @keyframes wk-msg-flash {
                    0%,
                    60% {
                        box-shadow: 0 0 0 4px rgba(255, 106, 26, 0.35);
                    }
                    100% {
                        box-shadow: 0 0 0 4px rgba(255, 106, 26, 0);
                    }
                }
            `}</style>

            {(pinned.length > 0 || pinError) && (
                <PinnedBar pinned={pinned} error={pinError} onJump={jumpTo} onUnpin={togglePin} onDismissError={() => setPinError(null)} />
            )}

            <div className="relative flex min-h-0 flex-1 flex-col">
            <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-5 sm:px-6">
                <div ref={contentRef} className="mx-auto w-full max-w-4xl space-y-3">
                <RequestRecap detail={detail} />

                {messages.map((m, i) => {
                    const day = dayOf(m.createdAt);
                    // Séparateur de journée au premier message de chaque jour
                    const showDay = i === 0 || dayOf(messages[i - 1].createdAt) !== day;
                    return (
                        <React.Fragment key={m.id}>
                            {showDay && (
                                <div className="font-mono-ui py-2 text-center text-[10px] uppercase tracking-[0.18em] text-[rgba(26,21,18,0.4)]">
                                    {day}
                                </div>
                            )}
                            <MessageItem
                                m={m}
                                mine={m.author?.id === myId}
                                assignment={m.meta?.assignmentId ? assignments.get(m.meta.assignmentId) : undefined}
                                seen={!!(myLast && m.id === myLast.id && otherReadAt && otherReadAt >= m.createdAt)}
                                checkinOpen={isStudent && m.id === openCheckinId}
                                mentorshipId={detail.id}
                                onSent={onSent}
                                isStudent={isStudent}
                                pinned={pinnedIds.includes(m.id)}
                                onTogglePin={() => togglePin(m)}
                                confusedTarget={m.kind === "confused" && m.meta?.replyTo ? byId.get(m.meta.replyTo) : undefined}
                                confusion={
                                    m.kind === "block" && isStudent
                                        ? confusedBlocks.has(m.id)
                                            ? "sent"
                                            : isOpen
                                              ? "available"
                                              : "none"
                                        : "none"
                                }
                            />
                        </React.Fragment>
                    );
                })}

                {typingUsers.length > 0 && (
                    <div className="flex items-center gap-2 text-xs text-[rgba(26,21,18,0.5)]">
                        <span className="flex gap-1">
                            {[0, 1, 2].map((i) => (
                                <span
                                    key={i}
                                    className="h-1.5 w-1.5 animate-bounce rounded-full bg-[rgba(26,21,18,0.35)]"
                                    style={{ animationDelay: `${i * 0.15}s` }}
                                />
                            ))}
                        </span>
                        {typingUsers[0].username} écrit…
                    </div>
                )}
                </div>
            </div>
            {awayFromBottom && (
                <button
                    type="button"
                    onClick={toBottom}
                    className="absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[var(--wk-ink)] px-3.5 py-2 text-xs font-semibold text-white shadow-lg"
                >
                    <ArrowDown className="h-3.5 w-3.5" />
                    {unseen > 0 ? `${unseen} nouveau${unseen > 1 ? "x" : ""} message${unseen > 1 ? "s" : ""}` : "Derniers messages"}
                </button>
            )}
            </div>

            <Composer detail={detail} messages={messages} startTyping={startTyping} stopTyping={stopTyping} onSent={onSent} />
        </div>
    );
}

/* ─── Les messages épinglés, en haut du fil ─── */

function PinnedBar({
    pinned,
    error,
    onJump,
    onUnpin,
    onDismissError,
}: {
    pinned: Message[];
    error: string | null;
    onJump: (id: string) => void;
    onUnpin: (m: Message) => void;
    onDismissError: () => void;
}) {
    const [open, setOpen] = useState(false);
    const shown = open ? pinned : pinned.slice(0, 1);

    const label = (m: Message) =>
        m.kind === "block" ? `${blockName(m)} — ${previewText(m.text, 60)}` : previewText(m.text, 90) || "Image";

    return (
        <div className="border-b border-[rgba(26,21,18,0.08)] bg-[var(--wk-paper)] px-3 py-2 sm:px-4">
            {error && (
                <p role="alert" className="mb-1.5 flex items-center justify-between gap-2 rounded-xl bg-red-50 px-3 py-1.5 text-xs text-red-700">
                    {error}
                    <button type="button" onClick={onDismissError} aria-label="Fermer">
                        <X className="h-3.5 w-3.5" />
                    </button>
                </p>
            )}
            {shown.map((m) => (
                <div key={m.id} className="flex items-center gap-2 text-xs">
                    <Pin className="h-3.5 w-3.5 shrink-0 text-[var(--wk-accent)]" />
                    <button type="button" onClick={() => onJump(m.id)} className="min-w-0 flex-1 truncate py-1 text-left font-medium hover:text-[var(--wk-accent)]">
                        {label(m)}
                    </button>
                    <button
                        type="button"
                        onClick={() => onUnpin(m)}
                        className="shrink-0 rounded-full p-1 text-[rgba(26,21,18,0.4)] hover:bg-white hover:text-[var(--wk-ink)]"
                        aria-label="Désépingler"
                        title="Désépingler"
                    >
                        <PinOff className="h-3.5 w-3.5" />
                    </button>
                </div>
            ))}
            {pinned.length > 1 && (
                <button
                    type="button"
                    onClick={() => setOpen((v) => !v)}
                    className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[rgba(26,21,18,0.55)] hover:text-[var(--wk-ink)]"
                >
                    <ChevronDown className={`h-3 w-3 transition ${open ? "rotate-180" : ""}`} />
                    {open ? "Réduire" : `${pinned.length - 1} autre${pinned.length > 2 ? "s" : ""} épinglé${pinned.length > 2 ? "s" : ""}`}
                </button>
            )}
        </div>
    );
}

/* ─── Le rappel de la demande, en tête du fil ─── */

function RequestRecap({ detail }: { detail: MentorshipDetail }) {
    return (
        <div className="mx-auto mb-4 max-w-xl rounded-2xl border border-dashed border-[rgba(26,21,18,0.18)] bg-[var(--wk-paper)] p-4 text-sm">
            <div className="font-mono-ui text-[10px] uppercase tracking-[0.18em] text-[rgba(26,21,18,0.5)]">
                La demande de {detail.student?.username} · {formatDate(detail.createdAt)}
            </div>
            <p className="mt-2 whitespace-pre-line leading-relaxed text-[rgba(26,21,18,0.8)]">{detail.need}</p>
            {detail.availability && (
                <p className="mt-2 text-xs text-[rgba(26,21,18,0.55)]">Disponibilités : {detail.availability}</p>
            )}
        </div>
    );
}

/* ─── Un message ─── */

function MessageItem({
    m,
    mine,
    assignment,
    seen,
    checkinOpen,
    mentorshipId,
    onSent,
    isStudent,
    pinned,
    onTogglePin,
    confusedTarget,
    confusion,
}: {
    m: Message;
    mine: boolean;
    assignment?: Assignment;
    seen: boolean;
    checkinOpen: boolean;
    mentorshipId: string;
    onSent: () => void;
    isStudent: boolean;
    pinned: boolean;
    onTogglePin: () => void;
    /** kind 'confused' : le bloc concerné */
    confusedTarget?: Message;
    /** kind 'block', côté élève : peut-il encore dire qu'il n'a pas compris ? */
    confusion: "available" | "sent" | "none";
}) {
    // Photo ouverte dans la visionneuse
    const [viewing, setViewing] = useState(false);
    // Événements du suivi : une ligne centrée, discrète
    if (m.kind === "event") {
        const done = m.meta?.event === "assignment_done";
        const streak = m.meta?.event === "duo_streak";
        return (
            <div className="flex justify-center py-1">
                <span
                    className={`inline-flex max-w-[90%] items-center gap-2 rounded-full px-3.5 py-1.5 text-center text-xs font-medium ${
                        done
                            ? "bg-emerald-50 text-emerald-700"
                            : streak
                              ? "bg-[rgba(255,106,26,0.1)] text-[#c24a0a]"
                              : "bg-[rgba(26,21,18,0.05)] text-[rgba(26,21,18,0.65)]"
                    }`}
                >
                    {done && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                    {streak && <FlammeIcon className="h-3.5 w-3.5 shrink-0" />}
                    {m.text}
                </span>
            </div>
        );
    }

    if (m.kind === "goal") {
        const reached = m.meta?.event === "goal_done";
        return (
            <div className="flex justify-center py-1">
                <div
                    className={`flex max-w-md items-center gap-3 rounded-2xl border px-4 py-3 text-sm ${
                        reached ? "border-emerald-200 bg-emerald-50" : "border-[rgba(26,21,18,0.1)] bg-white"
                    }`}
                >
                    {reached ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                    ) : (
                        <Target className="h-5 w-5 shrink-0 text-[var(--wk-accent)]" />
                    )}
                    <span className="font-medium">{m.text}</span>
                </div>
            </div>
        );
    }

    if (m.kind === "checkin") {
        return <CheckinCard m={m} open={checkinOpen} mentorshipId={mentorshipId} onSent={onSent} />;
    }

    // « Je n'ai pas compris » : une carte centrée, qui renvoie au bloc
    if (m.kind === "confused" && m.status === "visible") {
        return (
            <div id={`msg-${m.id}`} className="flex justify-center py-1">
                <div className="max-w-md rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm">
                    <div className="flex items-start gap-2">
                        <CircleHelp className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                        <p className="text-amber-900">
                            <span className="font-semibold">{mine ? "Tu as signalé ne pas avoir compris" : `${m.author?.username} n'a pas compris`}</span>{" "}
                            {confusedTarget ? (
                                <button type="button" onClick={() => jumpTo(confusedTarget.id)} className="font-semibold underline decoration-amber-400 underline-offset-2 hover:text-[var(--wk-accent)]">
                                    {blockName(confusedTarget)}
                                </button>
                            ) : (
                                blockName(undefined)
                            )}
                        </p>
                    </div>
                    {m.text && (
                        <div className="mt-2 rounded-xl bg-white/70 px-3 py-2 text-amber-950">
                            <MessageText text={m.text} />
                        </div>
                    )}
                    {!isStudent && (
                        <p className="mt-2 text-xs text-amber-900/70">
                            Réexplique autrement : un exemple concret, une méthode pas à pas ou un indice.
                        </p>
                    )}
                    <p className="mt-1.5 text-[11px] text-amber-900/50">{formatTime(m.createdAt)}</p>
                </div>
            </div>
        );
    }

    const blocked = m.status === "blocked";
    const fromModeration = m.authorRole === "moderator";
    const isBlock = m.kind === "block";
    const canPin = !blocked && (m.kind === "text" || isBlock);

    return (
        <div id={`msg-${m.id}`} className={`group flex gap-2.5 ${mine ? "flex-row-reverse" : ""}`}>
            {!mine &&
                (m.author?.id ? (
                    <AvatarDisplay name={m.author.username} userId={m.author.id} size="sm" className="shrink-0" />
                ) : (
                    <Initial name={m.author?.username || "?"} tone={fromModeration ? "ink" : "orange"} size={30} />
                ))}
            <div className={`flex flex-col ${isBlock ? "w-full max-w-[92%] sm:max-w-[82%]" : "max-w-[82%]"} ${mine ? "items-end" : "items-start"}`}>
                {!mine && (
                    <span className="mb-1 flex items-center gap-1.5 px-1 text-xs font-semibold text-[rgba(26,21,18,0.6)]">
                        {m.author?.username}
                        {fromModeration && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--wk-ink)] px-2 py-0.5 text-[10px] text-white">
                                <ShieldCheck className="h-3 w-3" /> Modération
                            </span>
                        )}
                    </span>
                )}

                {m.kind === "resource" && assignment && <ResourceCard a={assignment} />}
                {m.kind === "resource" && !assignment && (
                    <div className="rounded-2xl border border-dashed border-[rgba(26,21,18,0.15)] px-4 py-2 text-xs text-[rgba(26,21,18,0.5)]">
                        Ressource retirée du suivi
                    </div>
                )}

                {m.kind === "checkin_reply" && m.meta?.mood && (
                    <span className={`mb-1 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${MOOD_STYLE[m.meta.mood]}`}>
                        Point d&apos;étape · {MOOD_LABELS[m.meta.mood]}
                    </span>
                )}

                {m.attachment &&
                    (m.attachment.mime === "application/pdf" ? (
                        <PdfCard attachment={m.attachment} />
                    ) : (
                        <button
                            type="button"
                            onClick={() => setViewing(true)}
                            className="mb-1 block cursor-zoom-in overflow-hidden rounded-2xl border border-[rgba(26,21,18,0.1)] bg-white"
                            title="Agrandir la photo"
                        >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={m.attachment.url} alt={m.attachment.name} className="max-h-[26rem] max-w-full object-contain" loading="lazy" />
                        </button>
                    ))}

                {viewing && m.attachment && <ImageViewer src={m.attachment.url} name={m.attachment.name} onClose={() => setViewing(false)} />}

                {isBlock ? (
                    <BlockCard
                        id={m.id}
                        type={m.meta?.blockType}
                        title={m.meta?.blockTitle}
                        text={m.text}
                        hideHint={isStudent}
                        showHintNote={!isStudent}
                        className={`w-full ${blocked ? "!border-dashed !border-red-300" : ""}`}
                        footer={
                            confusion !== "none" && (
                                <ConfusedAction state={confusion} blockId={m.id} mentorshipId={mentorshipId} onSent={onSent} />
                            )
                        }
                    />
                ) : (
                    m.text && (
                        <div
                            className={`break-words rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                                blocked
                                    ? "border border-dashed border-red-300 bg-red-50 text-red-900"
                                    : mine
                                      ? "rounded-tr-md bg-[var(--wk-ink)] text-[var(--wk-paper)]"
                                      : fromModeration
                                        ? "rounded-tl-md border border-[var(--wk-ink)] bg-white"
                                        : "rounded-tl-md bg-[var(--wk-paper-2)]"
                            } ${m.kind === "resource" ? "mt-1" : ""}`}
                        >
                            <MessageText text={m.text} />
                        </div>
                    )
                )}

                <span className="mt-1 flex items-center gap-1.5 px-1 text-[11px] text-[rgba(26,21,18,0.4)]">
                    {blocked ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-red-600">
                            <AlertTriangle className="h-3 w-3" />
                            Non envoyé — {(m.blockedReasons || []).join(", ")}
                        </span>
                    ) : (
                        <>
                            {pinned && <Pin className="h-3 w-3 text-[var(--wk-accent)]" aria-label="Épinglé" />}
                            {formatTime(m.createdAt)}
                            {seen && <span className="font-semibold text-[rgba(26,21,18,0.55)]">· Vu</span>}
                            {canPin && (
                                <button
                                    type="button"
                                    onClick={onTogglePin}
                                    className="ml-1 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-semibold text-[rgba(26,21,18,0.45)] transition hover:bg-[var(--wk-paper-2)] hover:text-[var(--wk-ink)] focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                                    title={pinned ? "Retirer des messages épinglés" : "Épingler en haut de la conversation"}
                                >
                                    {pinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
                                    {pinned ? "Désépingler" : "Épingler"}
                                </button>
                            )}
                        </>
                    )}
                </span>
            </div>
        </div>
    );
}

/* ─── « Je n'ai pas compris », sous un bloc (élève) ─── */

function ConfusedAction({
    state,
    blockId,
    mentorshipId,
    onSent,
}: {
    state: "available" | "sent";
    blockId: string;
    mentorshipId: string;
    onSent: () => void;
}) {
    const [open, setOpen] = useState(false);
    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (state === "sent") {
        return (
            <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                <CircleHelp className="h-3.5 w-3.5" /> Signalé : ton bénévole va te le réexpliquer
            </p>
        );
    }

    const send = async () => {
        setSending(true);
        setError(null);
        try {
            await api(`/api/suivi/${mentorshipId}/messages`, { method: "POST", json: { kind: "confused", replyTo: blockId, text: text.trim() } });
            setOpen(false);
            onSent();
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Envoi impossible.");
            if (err instanceof ApiError && err.status === 422) onSent();
        } finally {
            setSending(false);
        }
    };

    if (!open) {
        return (
            <button
                type="button"
                onClick={() => setOpen(true)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[rgba(26,21,18,0.12)] bg-white px-3 py-1.5 text-xs font-semibold text-[rgba(26,21,18,0.7)] transition hover:border-amber-400 hover:text-amber-800"
            >
                <CircleHelp className="h-3.5 w-3.5" /> Je n&apos;ai pas compris
            </button>
        );
    }

    return (
        <div className="mt-3 rounded-2xl bg-amber-50 p-3">
            <textarea
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, MAX_CONFUSED_LENGTH))}
                rows={2}
                autoFocus
                placeholder="Qu'est-ce qui te bloque ? (facultatif)"
                className="w-full resize-none rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm outline-none focus:border-amber-400"
            />
            {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
            <div className="mt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setOpen(false)} className="wk-chip !py-1.5 text-xs">
                    Annuler
                </button>
                <button type="button" onClick={send} disabled={sending} className="wk-btn-ink !px-3.5 !py-1.5 text-xs disabled:opacity-50">
                    {sending && <Spinner className="h-3.5 w-3.5" />}
                    Prévenir mon bénévole
                </button>
            </div>
        </div>
    );
}

function formatSize(bytes: number): string {
    if (!bytes) return "";
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
    return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} Mo`;
}

/**
 * Envoie une pièce jointe en morceaux de 6 Mo et renvoie sa clé de stockage.
 * L'hébergement coupe les requêtes de plus de ~15 Mo (page 502 de
 * Cloudflare) : un PDF de 20 Mo ne peut pas partir d'un seul bloc.
 */
async function uploadInParts(mentorshipId: string, file: File): Promise<string> {
    const url = `/api/suivi/${mentorshipId}/attachments`;
    const { key, uploadId, partSize } = await api<{ key: string; uploadId: string; partSize: number }>(url, {
        method: "POST",
        json: { action: "start", type: file.type, size: file.size },
    });
    try {
        for (let part = 1, start = 0; start < file.size; part++, start += partSize) {
            const q = new URLSearchParams({ key, uploadId, part: String(part) });
            await api(`${url}?${q}`, {
                method: "PUT",
                headers: { "Content-Type": "application/octet-stream" },
                body: file.slice(start, start + partSize),
            });
        }
        await api(url, { method: "POST", json: { action: "complete", key, uploadId } });
        return key;
    } catch (err) {
        void api(url, { method: "POST", json: { action: "abort", key, uploadId } }).catch(() => {});
        throw err;
    }
}

function PdfCard({ attachment }: { attachment: NonNullable<Message["attachment"]> }) {
    return (
        <div className="mb-1 flex w-72 max-w-full items-center gap-3 rounded-2xl border border-[rgba(26,21,18,0.1)] bg-white px-3 py-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <FileText className="h-5 w-5" />
            </span>
            <a href={attachment.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 hover:underline" title="Ouvrir le PDF">
                <span className="block truncate text-sm font-semibold text-[var(--wk-ink)]">{attachment.name}</span>
                <span className="text-[11px] text-[rgba(26,21,18,0.5)]">PDF{attachment.size ? ` · ${formatSize(attachment.size)}` : ""}</span>
            </a>
            <a
                href={`${attachment.url}?download=1`}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[rgba(26,21,18,0.55)] transition hover:bg-[var(--wk-paper-2)] hover:text-[var(--wk-ink)]"
                aria-label={`Télécharger ${attachment.name}`}
                title="Télécharger"
            >
                <Download className="h-4 w-4" />
            </a>
        </div>
    );
}

function ResourceCard({ a }: { a: Assignment }) {
    const meta = KIND_META[a.kind];
    return (
        <a
            href={a.url}
            className="group flex w-72 max-w-full items-center gap-3 rounded-2xl border border-[rgba(26,21,18,0.1)] bg-white p-3 text-left text-[var(--wk-ink)] transition hover:border-[rgba(26,21,18,0.25)]"
        >
            <KindBadge kind={a.kind} />
            <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-semibold uppercase tracking-wide" style={{ color: meta.color }}>
                    {meta.label} à faire
                </span>
                <span className="block truncate text-sm font-semibold">{a.title}</span>
                {a.dueAt && (
                    <span className="mt-0.5 flex items-center gap-1 text-[11px] text-[rgba(26,21,18,0.5)]">
                        <CalendarDays className="h-3 w-3" /> pour le {formatDate(a.dueAt)}
                    </span>
                )}
            </span>
            {a.doneAt ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-label="Terminée" />
            ) : (
                <ExternalLink className="h-4 w-4 shrink-0 text-[rgba(26,21,18,0.35)] group-hover:text-[var(--wk-accent)]" />
            )}
        </a>
    );
}

/* ─── Point d'étape ─── */

function CheckinCard({ m, open, mentorshipId, onSent }: { m: Message; open: boolean; mentorshipId: string; onSent: () => void }) {
    const [mood, setMood] = useState<Mood | null>(null);
    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const send = async () => {
        if (!mood) return;
        setSending(true);
        setError(null);
        try {
            await api(`/api/suivi/${mentorshipId}/messages`, { method: "POST", json: { kind: "checkin_reply", mood, text } });
            onSent();
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Envoi impossible.");
        } finally {
            setSending(false);
        }
    };

    return (
        <div className="mx-auto max-w-md rounded-3xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm">
            <div className="flex items-center gap-2 font-semibold text-emerald-800">
                <Target className="h-4 w-4" /> {m.text}
            </div>
            {open ? (
                <>
                    <div className="mt-3 flex flex-wrap gap-2">
                        {(Object.keys(MOOD_LABELS) as Mood[]).map((k) => (
                            <button
                                key={k}
                                type="button"
                                onClick={() => setMood(k)}
                                aria-pressed={mood === k}
                                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                                    mood === k ? MOOD_STYLE[k] + " ring-2 ring-offset-1 ring-current" : "border-[rgba(26,21,18,0.12)] bg-white"
                                }`}
                            >
                                {MOOD_LABELS[k]}
                            </button>
                        ))}
                    </div>
                    <textarea
                        value={text}
                        onChange={(e) => setText(e.target.value.slice(0, 500))}
                        rows={2}
                        placeholder="Un mot pour ton bénévole ? (facultatif)"
                        className="mt-3 w-full resize-none rounded-2xl border border-[rgba(26,21,18,0.12)] bg-white px-3 py-2 text-sm outline-none focus:border-emerald-400"
                    />
                    {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
                    <button type="button" onClick={send} disabled={!mood || sending} className="wk-btn-ink mt-3 !px-4 !py-2 text-xs disabled:opacity-50">
                        {sending && <Spinner className="h-3.5 w-3.5" />}
                        Répondre
                    </button>
                </>
            ) : (
                <p className="mt-1 text-xs text-emerald-800/70">{formatDate(m.createdAt)}</p>
            )}
        </div>
    );
}

/* ─── Zone de saisie ─── */

/**
 * Premier message du bénévole, prêt à personnaliser : c'est le même pour tout
 * le monde (se présenter, montrer qu'on a lu, poser la première question), et
 * c'est souvent celui qui décide si l'élève revient.
 */
function firstMessage(detail: MentorshipDetail): string {
    const student = detail.student?.username || "";
    const mentor = detail.mentor?.username || "";
    const resumed = (detail.mentorHistory?.length || 0) > 1;
    const need = previewText(detail.need || "", 140);
    const byGoal: Record<string, string> = {
        examen: "Ton examen a lieu quand, et sur quels chapitres ?",
        moyenne: "Tu as un devoir corrigé récent à me montrer ? Une photo suffit, avec le trombone.",
        comprendre: "C'est quel chapitre exactement, et qu'est-ce qui coince le plus ?",
        methode: "Comment tu t'organises en ce moment pour travailler à la maison ?",
        decrochage: "Pas de pression : on va y aller petit à petit, à ton rythme.",
    };
    const lines = resumed
        ? [
              `Salut ${student} ! Je suis ${mentor}, je reprends ton suivi en ${detail.subject}.`,
              "J'ai lu tout votre historique : on continue là où vous en étiez.",
              "Dis-moi où tu en es depuis votre dernier échange ?",
          ]
        : [
              `Salut ${student} ! Je suis ${mentor}, bénévole sur Workyt, et je vais t'accompagner en ${detail.subject}.`,
              need ? `J'ai bien lu ta demande : « ${need} »` : "J'ai bien lu ta demande.",
              byGoal[detail.goalType] || "Pour bien démarrer, dis-moi où tu en es et ce qui te bloque le plus.",
              "Réponds-moi quand tu peux, je repasse régulièrement.",
          ];
    return lines.join("\n\n").slice(0, MAX_MESSAGE_LENGTH);
}

function Composer({
    detail,
    messages,
    startTyping,
    stopTyping,
    onSent,
}: {
    detail: MentorshipDetail;
    messages: Message[];
    startTyping: (words?: number) => void;
    stopTyping: () => void;
    onSent: () => void;
}) {
    const [text, setText] = useState("");
    const [file, setFile] = useState<File | null>(null);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [mode, setMode] = useState<"message" | "block">("message");
    const [mathOpen, setMathOpen] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);
    const [boardOpen, setBoardOpen] = useState(false);
    // Dessin en cours : gardé tant que le message n'est pas parti, pour le reprendre
    const [boardDoc, setBoardDoc] = useState<BoardDoc | null>(null);
    const lastTyping = useRef(0);
    const [suggestionDismissed, setSuggestionDismissed] = useState(false);

    const onChange = (v: string) => {
        setText(v.slice(0, MAX_MESSAGE_LENGTH));
        const now = Date.now();
        if (now - lastTyping.current > 2500) {
            lastTyping.current = now;
            startTyping(v.trim() ? v.trim().split(/\s+/).length : 0);
        }
    };
    const field = useMarkdownField(text, onChange, MAX_MESSAGE_LENGTH);
    // Même filtre que le serveur, vérifié pendant la frappe : on prévient AVANT
    // l'envoi plutôt que de bloquer le message et d'alerter la modération.
    const contact = useMemo(() => checkForContactDetails(text), [text]);

    const pickFile = async (f: File | null) => {
        setError(null);
        if (!f) return setFile(null);
        // Certains sélecteurs Android (Drive, gestionnaire de fichiers) ne donnent
        // aucun type : on se fie alors à l'extension, le serveur vérifie le contenu.
        const type = f.type || (/\.pdf$/i.test(f.name) ? "application/pdf" : "");
        if (!ALLOWED_ATTACHMENT_TYPES.includes(type)) {
            setFile(null);
            return setError("Seuls les images (JPEG, PNG, WebP, GIF) et les PDF peuvent être joints.");
        }
        if (f.size > MAX_ATTACHMENT_BYTES) {
            setFile(null);
            return setError(`Ce fichier pèse ${formatSize(f.size)} : la limite est de 20 Mo. Tu peux l'envoyer en plusieurs parties (un PDF par chapitre, par exemple).`);
        }
        // Sur téléphone, un fichier choisi depuis Drive, Photos ou Fichiers n'est
        // qu'une référence lue au moment de l'envoi : une lecture qui échoue
        // (permission expirée, fichier encore dans le cloud) fait échouer la
        // requête en « erreur réseau ». On le copie en mémoire dès maintenant.
        try {
            const bytes = await f.arrayBuffer();
            setFile(new File([bytes], f.name || (type === "application/pdf" ? "document.pdf" : "image"), { type }));
        } catch {
            setFile(null);
            setError("Ce fichier n'a pas pu être lu. S'il est sur Drive ou iCloud, télécharge-le d'abord sur ton téléphone, puis réessaie.");
        }
    };

    const closed = detail.status === "closed" || detail.status === "cancelled";
    const waiting = detail.status === "pending";
    const readOnly = closed || (waiting && detail.viewer !== "student" && detail.viewer !== "moderator");
    const staff = detail.viewer === "mentor" || detail.viewer === "moderator";
    // Le bénévole du suivi n'a encore rien écrit : on lui propose un premier message
    const mentorId = detail.mentor?.id;
    const showFirstMessage =
        detail.viewer === "mentor" &&
        detail.status === "active" &&
        !suggestionDismissed &&
        !text.trim() &&
        !messages.some((m) => m.author?.id === mentorId && (m.kind === "text" || m.kind === "block"));

    if (readOnly) {
        return (
            <div className="border-t border-[rgba(26,21,18,0.08)] bg-[var(--wk-paper)] px-5 py-4 text-center text-sm text-[rgba(26,21,18,0.55)]">
                {closed ? "Ce suivi est terminé : la conversation est conservée en lecture seule." : "La conversation s'ouvrira quand un bénévole aura pris la demande."}
            </div>
        );
    }

    if (mode === "block") {
        return <BlockComposer mentorshipId={detail.id} onCancel={() => setMode("message")} onSent={onSent} />;
    }

    const send = async () => {
        const clean = text.trim();
        if ((!clean && !file) || sending || contact.blocked) return;
        setSending(true);
        setError(null);
        stopTyping();
        try {
            const upload = file ? { key: await uploadInParts(detail.id, file), name: file.name } : null;
            await api(`/api/suivi/${detail.id}/messages`, { method: "POST", json: { text: clean, upload } });
            setText("");
            setFile(null);
            setBoardDoc(null);
            onSent();
        } catch (err) {
            setError(
                err instanceof ApiError
                    ? err.status === 413
                        ? "Fichier trop lourd pour être envoyé (20 Mo maximum)."
                        : err.message
                    : file
                      ? "La connexion a été coupée pendant l'envoi du fichier. Vérifie ton réseau (le Wi-Fi est plus sûr pour un gros PDF) et réessaie : ton message est conservé."
                      : "Envoi impossible : vérifie ta connexion et réessaie."
            );
            // Un message bloqué est conservé côté serveur : on l'affiche au rechargement
            if (err instanceof ApiError && err.status === 422) {
                setText("");
                onSent();
            }
        } finally {
            setSending(false);
        }
    };

    return (
        <div className="border-t border-[rgba(26,21,18,0.08)] bg-white px-3 pb-3 pt-2 sm:px-4">
            {/* Aligné sur le fil de messages, même en plein écran */}
            <div className="mx-auto w-full max-w-4xl">
                {showFirstMessage && (
                    <div className="mb-2 rounded-2xl border border-[rgba(255,106,26,0.25)] bg-[rgba(255,106,26,0.05)] p-3">
                        <div className="flex items-baseline justify-between gap-3">
                            <span className="text-xs font-semibold">Ton premier message, prêt à personnaliser</span>
                            <button
                                type="button"
                                onClick={() => setSuggestionDismissed(true)}
                                className="text-[11px] text-[rgba(26,21,18,0.5)] hover:text-[var(--wk-ink)]"
                            >
                                Non merci
                            </button>
                        </div>
                        <p className="mt-1.5 line-clamp-3 whitespace-pre-line text-xs leading-relaxed text-[rgba(26,21,18,0.65)]">{firstMessage(detail)}</p>
                        <button
                            type="button"
                            onClick={() => {
                                onChange(firstMessage(detail));
                                requestAnimationFrame(() => field.ref.current?.focus());
                            }}
                            className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--wk-ink)] px-3.5 py-1.5 text-xs font-semibold text-white transition-transform duration-150 ease-out active:scale-[0.97]"
                        >
                            Utiliser et modifier
                        </button>
                    </div>
                )}
                {error && (
                    <p role="alert" className="mb-2 flex gap-2 rounded-2xl bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-700">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
                    </p>
                )}
                {contact.blocked && (
                    <p role="status" className="mb-2 flex gap-2 rounded-2xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>
                            Ce message ne pourra pas être envoyé : il contient {contact.reasons.join(", ")}. Pour la sécurité de tous, les échanges restent sur
                            Workyt. Reformule sans ces informations. Pour un document, utilise le trombone (images et PDF jusqu&apos;à 20 Mo).
                        </span>
                    </p>
                )}
                {file && (
                    <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-[var(--wk-paper-2)] px-3 py-1 text-xs">
                        {file.type === "application/pdf" ? <FileText className="h-3.5 w-3.5" /> : <ImagePlus className="h-3.5 w-3.5" />}
                        <span className="max-w-[200px] truncate">{file.name}</span>
                        <span className="text-[rgba(26,21,18,0.5)]">{formatSize(file.size)}</span>
                        <button type="button" onClick={() => setFile(null)} aria-label="Retirer le fichier">
                            <X className="h-3.5 w-3.5" />
                        </button>
                    </div>
                )}
                {mathOpen && (
                    <MathPanel
                        onClose={() => setMathOpen(false)}
                        onInsert={(latex) => {
                            field.insert(`$${latex}$`);
                            setMathOpen(false);
                        }}
                    />
                )}
                {/* Aperçu dès que le message contient une formule, du gras ou une liste */}
                {hasFormatting(text) && (
                    <div className="mb-2 max-h-48 overflow-y-auto rounded-2xl border border-dashed border-[rgba(26,21,18,0.15)] bg-[var(--wk-paper)] px-4 py-2.5 text-sm leading-relaxed">
                        <span className="font-mono-ui mb-1 block text-[10px] uppercase tracking-[0.18em] text-[rgba(26,21,18,0.45)]">Aperçu</span>
                        <MessageText text={text} />
                    </div>
                )}
                <div className="flex items-end gap-2">
                    <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[rgba(26,21,18,0.55)] transition hover:bg-[var(--wk-paper-2)] hover:text-[var(--wk-ink)]"
                        aria-label="Joindre une image ou un PDF"
                        title="Joindre une photo ou un PDF (20 Mo max.)"
                    >
                        <Paperclip className="h-5 w-5" />
                    </button>
                    <button
                        type="button"
                        onClick={() => setBoardOpen(true)}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[rgba(26,21,18,0.55)] transition hover:bg-[var(--wk-paper-2)] hover:text-[var(--wk-ink)]"
                        aria-label="Dessiner au tableau blanc"
                        title="Tableau blanc : dessine un schéma, une courbe, une formule… et envoie-le en image"
                    >
                        <PenTool className="h-5 w-5" />
                    </button>
                    {boardOpen && (
                        <BoardComposerModal
                            initialDoc={boardDoc}
                            onClose={(doc) => {
                                setBoardDoc(doc);
                                setBoardOpen(false);
                            }}
                            onAttach={(f, doc) => {
                                setBoardDoc(doc);
                                pickFile(f);
                                setBoardOpen(false);
                            }}
                        />
                    )}
                    <input
                        ref={fileRef}
                        type="file"
                        accept={ALLOWED_ATTACHMENT_TYPES.join(",")}
                        className="hidden"
                        onChange={(e) => {
                            pickFile(e.target.files?.[0] || null);
                            e.target.value = "";
                        }}
                    />
                    <textarea
                        ref={field.ref}
                        value={text}
                        onChange={(e) => onChange(e.target.value)}
                        onBlur={stopTyping}
                        onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                send();
                            }
                        }}
                        rows={1}
                        placeholder={
                            waiting
                                ? "Ajoute des précisions pour le bénévole qui prendra ta demande…"
                                : detail.viewer === "moderator"
                                  ? "Écrire en tant que modération…"
                                  : "Écris ton message…"
                        }
                        className="max-h-40 min-h-[44px] flex-1 resize-none rounded-3xl border border-[rgba(26,21,18,0.12)] bg-[var(--wk-paper)] px-4 py-2.5 text-sm leading-relaxed outline-none transition focus:border-[var(--wk-accent)] focus:bg-white"
                        style={{ fieldSizing: "content" } as React.CSSProperties}
                        aria-label="Message"
                    />
                    <button
                        type="button"
                        onClick={send}
                        disabled={sending || contact.blocked || (!text.trim() && !file)}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--wk-accent)] text-white shadow-[0_3px_0_#c24a0a] transition hover:-translate-y-px disabled:opacity-40 disabled:shadow-none"
                        aria-label="Envoyer"
                    >
                        {sending ? <Spinner className="h-4 w-4 !border-white/40 !border-t-white" /> : <Send className="h-4 w-4" />}
                    </button>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 px-2">
                    <FormatToolbar field={field} mathOpen={mathOpen} onToggleMath={() => setMathOpen((v) => !v)}>
                        {staff && !waiting && (
                            <>
                                <span className="mx-1 h-4 w-px bg-[rgba(26,21,18,0.12)]" aria-hidden />
                                <button
                                    type="button"
                                    onClick={() => setMode("block")}
                                    className={toolbarButton}
                                    title="Envoyer une définition, une méthode, un indice…"
                                >
                                    <Blocks className="h-3.5 w-3.5" />
                                    <span className="text-[11px] font-semibold">Bloc</span>
                                </button>
                                <QuickReplies current={text} onInsert={(r) => field.insert(r)} />
                            </>
                        )}
                    </FormatToolbar>
                    <p className="hidden items-center gap-1.5 text-[11px] text-[rgba(26,21,18,0.45)] sm:flex">
                        <Info className="h-3 w-3 shrink-0" />
                        Échanges conservés · pas de numéro ni de réseau social · Entrée pour envoyer, Maj+Entrée pour aller à la ligne
                    </p>
                </div>
            </div>
        </div>
    );
}
