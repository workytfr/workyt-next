import mongoose from 'mongoose';
import Mentorship, { IMentorship } from '@/models/Mentorship';
import MentorshipMessage from '@/models/MentorshipMessage';
import MentorProfile from '@/models/MentorProfile';
import User from '@/models/User';
import { activeLoadByMentor } from './notify';
import type { SuiviViewerRole } from './access';
import { nextEmailReminderAt } from './config';

/**
 * Ce que chacun a le droit de voir d'un suivi.
 *
 *  - l'élève : tout, sauf les notes privées du bénévole et le mot de relais ;
 *  - le bénévole en charge et la modération : tout ;
 *  - un bénévole « candidat » (demande en file) : la demande seule.
 */

export interface PublicUser {
  id: string;
  username: string;
  role?: string;
}

async function usersById(ids: unknown[]): Promise<Map<string, PublicUser>> {
  const unique = [...new Set(ids.filter(Boolean).map(String))];
  if (!unique.length) return new Map();
  const users = await User.find({ _id: { $in: unique } })
    .select('username role')
    .lean<{ _id: mongoose.Types.ObjectId; username: string; role: string }[]>();
  return new Map(users.map((u) => [u._id.toString(), { id: u._id.toString(), username: u.username, role: u.role }]));
}

function iso(d?: Date | null) {
  return d ? new Date(d).toISOString() : null;
}

export async function serializeMentorship(m: IMentorship, viewer: SuiviViewerRole) {
  const users = await usersById([m.student, m.mentor, ...m.mentorHistory.map((h) => h.mentor)]);
  const mentorProfile = m.mentor
    ? await MentorProfile.findOne({ user: m.mentor }).select('bio subjects').lean<{ bio: string; subjects: string[] }>()
    : null;

  const base = {
    id: m._id.toString(),
    status: m.status,
    format: m.format,
    subject: m.subject,
    level: m.level,
    need: m.need,
    goalType: m.goalType,
    availability: m.availability,
    createdAt: iso(m.createdAt),
    student: users.get(String(m.student)) || null,
    viewer
  };

  if (viewer === 'candidate') {
    // Un bénévole qui hésite à prendre la demande voit la demande et le mot de
    // relais éventuel (pour savoir s'il s'agit d'une reprise), rien d'autre.
    return { ...base, handoffNote: m.handoffNote || null, resumed: m.mentorHistory.length > 0 };
  }

  const staff = viewer === 'mentor' || viewer === 'moderator';

  return {
    ...base,
    roomKey: m.roomKey,
    mentor: m.mentor
      ? { ...(users.get(String(m.mentor)) || { id: String(m.mentor), username: 'Bénévole' }), bio: mentorProfile?.bio || '' }
      : null,
    matchedAt: iso(m.matchedAt),
    pausedAt: iso(m.pausedAt),
    closedAt: iso(m.closedAt),
    goals: m.goals.map((g) => ({
      id: String(g._id),
      title: g.title,
      done: g.done,
      doneAt: iso(g.doneAt)
    })),
    assignments: m.assignments.map((a) => ({
      id: String(a._id),
      kind: a.kind,
      title: a.title,
      url: a.url,
      note: a.note || '',
      dueAt: iso(a.dueAt),
      assignedAt: iso(a.assignedAt),
      doneAt: iso(a.doneAt),
      doneSource: a.doneSource || null,
      alreadyDone: !!a.alreadyDone,
      score: a.score ?? null,
      maxScore: a.maxScore ?? null
    })),
    checkin: m.checkin?.askedAt
      ? { askedAt: iso(m.checkin.askedAt), answeredAt: iso(m.checkin.answeredAt), mood: m.checkin.mood || null }
      : null,
    nextCheckinAt: iso(m.nextCheckinAt),
    duoStreak: { current: m.duoStreak?.current || 0, best: m.duoStreak?.best || 0 },
    emailRemindersOff: !!m.emailRemindersOff,
    // Relance par e-mail : réservé au bénévole et à la modération
    nextEmailReminderAt: staff ? iso(nextEmailReminderAt(m.emailReminderAt)) : undefined,
    lastReadAt: { student: iso(m.lastReadAt?.student), mentor: iso(m.lastReadAt?.mentor) },
    closure: m.closure?.outcome
      ? {
          outcome: m.closure.outcome,
          summary: m.closure.summary || '',
          studentFeedback: m.closure.studentFeedback || null,
          byStudent: String(m.closure.by) === String(m.student)
        }
      : null,
    // Réservé au bénévole et à la modération
    pinnedMessageIds: (m.pinnedMessages || []).map(String),
    mentorNotes: staff ? m.mentorNotes : undefined,
    handoffNote: staff ? m.handoffNote || null : undefined,
    mentorHistory: staff
      ? m.mentorHistory.map((h) => ({
          mentor: users.get(String(h.mentor)) || { id: String(h.mentor), username: 'Bénévole' },
          from: iso(h.from),
          to: iso(h.to),
          reason: h.reason || null,
          note: h.note || ''
        }))
      : undefined
  };
}

/** Le fil d'un suivi. Les messages bloqués ne sont visibles que de leur auteur et de la modération. */
export async function listMessages(m: IMentorship, viewer: SuiviViewerRole, userId: string, since?: Date | null) {
  const filter: Record<string, unknown> = { mentorship: m._id };
  if (since) filter.createdAt = { $gt: since };
  if (viewer !== 'moderator') {
    filter.$or = [{ status: 'visible' }, { status: 'blocked', author: new mongoose.Types.ObjectId(userId) }];
  }

  const messages = await MentorshipMessage.find(filter).sort({ createdAt: 1 }).limit(since ? 200 : 500).lean<any[]>();
  const users = await usersById(messages.map((x) => x.author));

  return messages.map((x) => ({
    id: x._id.toString(),
    authorRole: x.authorRole,
    author: x.author ? users.get(String(x.author)) || null : null,
    kind: x.kind,
    text: x.text,
    attachment: x.attachment?.key
      ? {
          name: x.attachment.name,
          mime: x.attachment.mime,
          size: x.attachment.size || 0,
          url: `/api/suivi/${m._id.toString()}/messages/${x._id.toString()}/attachment`
        }
      : null,
    meta: x.meta
      ? {
          assignmentId: x.meta.assignmentId ? String(x.meta.assignmentId) : null,
          goalId: x.meta.goalId ? String(x.meta.goalId) : null,
          mood: x.meta.mood || null,
          event: x.meta.event || null,
          blockType: x.meta.blockType || null,
          blockTitle: x.meta.blockTitle || null,
          replyTo: x.meta.replyTo ? String(x.meta.replyTo) : null
        }
      : null,
    status: x.status,
    blockedReasons: x.status === 'blocked' ? x.blockedReasons || [] : undefined,
    createdAt: iso(x.createdAt)
  }));
}

/** Résumé d'un suivi pour les listes (pas de contenu de conversation) */
async function summarize(
  list: IMentorship[],
  perspective: 'student' | 'mentor' | 'moderator',
  userId?: string,
  opts: { activityFor?: string } = {}
) {
  const users = await usersById(list.flatMap((m) => [m.student, m.mentor]));
  const unread = new Map<string, number>();
  const activity = opts.activityFor ? await conversationActivity(list) : null;
  const reach = opts.activityFor ? await studentReach(list) : null;

  if (userId && list.length) {
    // Messages non lus : postérieurs au dernier passage, écrits par quelqu'un d'autre
    await Promise.all(
      list.map(async (m) => {
        const readAt = perspective === 'student' ? m.lastReadAt?.student : m.lastReadAt?.mentor;
        const n = await MentorshipMessage.countDocuments({
          mentorship: m._id,
          status: 'visible',
          author: { $ne: new mongoose.Types.ObjectId(userId) },
          ...(readAt ? { createdAt: { $gt: readAt } } : {})
        });
        unread.set(m._id.toString(), n);
      })
    );
  }

  return list.map((m) => ({
    id: m._id.toString(),
    status: m.status,
    format: m.format,
    subject: m.subject,
    level: m.level,
    goalType: m.goalType,
    need: perspective === 'student' ? undefined : m.need,
    student: users.get(String(m.student)) || null,
    mentor: m.mentor ? users.get(String(m.mentor)) || null : null,
    createdAt: iso(m.createdAt),
    matchedAt: iso(m.matchedAt),
    closedAt: iso(m.closedAt),
    lastMessageAt: iso(m.lastMessageAt),
    lastStudentActivityAt: iso(m.lastStudentActivityAt),
    lastMentorActivityAt: iso(m.lastMentorActivityAt),
    goals: { total: m.goals.length, done: m.goals.filter((g) => g.done).length },
    assignments: { total: m.assignments.length, done: m.assignments.filter((a) => a.doneAt).length },
    checkinMood: m.checkin?.answeredAt ? m.checkin.mood || null : null,
    checkinPending: !!m.checkin?.askedAt && !m.checkin?.answeredAt,
    duoStreak: m.duoStreak?.current || 0,
    resumed: m.mentorHistory.length > (m.mentor ? 1 : 0),
    outcome: m.closure?.outcome || null,
    unread: unread.get(m._id.toString()) || 0,
    ...(activity && opts.activityFor ? { activity: activityOf(m, opts.activityFor, activity) } : {}),
    ...(reach ? { reach: reachOf(m, reach) } : {})
  }));
}

/**
 * Côté bénévole : l'élève a-t-il vu la réponse, est-il revenu sur Workyt,
 * peut-on le relancer par e-mail ? C'est ce qui permet de comprendre un
 * silence au lieu de le subir. Aucune adresse n'est exposée.
 */
async function studentReach(list: IMentorship[]) {
  const ids = [...new Set(list.map((m) => String(m.student)))];
  const users = await User.find({ _id: { $in: ids } })
    .select('lastSeenAt email')
    .lean<{ _id: mongoose.Types.ObjectId; lastSeenAt?: Date; email?: string }[]>();
  return new Map(users.map((u) => [u._id.toString(), { siteAt: u.lastSeenAt || null, hasEmail: !!u.email }]));
}

function reachOf(m: IMentorship, reach: Map<string, { siteAt: Date | null; hasEmail: boolean }>) {
  const r = reach.get(String(m.student));
  const nextEmail = nextEmailReminderAt(m.emailReminderAt);
  return {
    seenAt: iso(m.lastReadAt?.student),
    siteAt: iso(r?.siteAt),
    emailAt: iso(m.emailReminderAt),
    emailOff: !!m.emailRemindersOff,
    canEmail: !!r?.hasEmail && !m.emailRemindersOff && !nextEmail,
    nextEmailAt: iso(nextEmail)
  };
}

type MessageStats = { student: number; mentor: number; first: Date | null; last: Date | null };

/**
 * Messages réellement écrits (texte, bloc de cours, réponses) : les traces
 * automatiques d'un objectif ajouté ou d'une ressource assignée n'en sont pas.
 */
const WRITTEN_KINDS = ['text', 'block', 'checkin_reply', 'confused'];

/** Volume de la conversation de chaque suivi, en une seule requête (index mentorship + createdAt) */
async function conversationActivity(list: IMentorship[]) {
  const stats = new Map<string, MessageStats>();
  if (!list.length) return stats;
  const rows = await MentorshipMessage.aggregate<{ _id: { m: mongoose.Types.ObjectId; role: string }; n: number; first: Date; last: Date }>([
    { $match: { mentorship: { $in: list.map((m) => m._id) }, status: 'visible', authorRole: { $in: ['student', 'mentor'] }, kind: { $in: WRITTEN_KINDS } } },
    { $group: { _id: { m: '$mentorship', role: '$authorRole' }, n: { $sum: 1 }, first: { $min: '$createdAt' }, last: { $max: '$createdAt' } } }
  ]);
  for (const r of rows) {
    const key = r._id.m.toString();
    const s = stats.get(key) || { student: 0, mentor: 0, first: null, last: null };
    if (r._id.role === 'student') s.student = r.n;
    else s.mentor = r.n;
    if (!s.first || r.first < s.first) s.first = r.first;
    if (!s.last || r.last > s.last) s.last = r.last;
    stats.set(key, s);
  }
  return stats;
}

/**
 * Messages et durée d'un suivi vus par un bénévole : la durée ne compte que
 * ses propres passages (un suivi repris ne lui attribue pas le temps de l'autre).
 */
function activityOf(m: IMentorship, mentorId: string, stats: Map<string, MessageStats>) {
  const s = stats.get(m._id.toString()) || { student: 0, mentor: 0, first: null, last: null };
  const stints = m.mentorHistory.filter((h) => String(h.mentor) === mentorId);
  const now = Date.now();
  const end = m.closedAt ? new Date(m.closedAt).getTime() : now;
  const ms = stints.reduce((sum, h) => {
    const from = new Date(h.from).getTime();
    const to = h.to ? new Date(h.to).getTime() : end;
    return sum + Math.max(0, to - from);
  }, 0);
  return {
    messages: s.student + s.mentor,
    studentMessages: s.student,
    mentorMessages: s.mentor,
    firstMessageAt: iso(s.first),
    lastMessageAt: iso(s.last),
    since: iso(stints[0]?.from || m.matchedAt),
    durationDays: Math.floor(ms / 86400000)
  };
}

export async function listForStudent(userId: string) {
  const list = await Mentorship.find({ student: userId }).sort({ updatedAt: -1 }).limit(30);
  return summarize(list, 'student', userId);
}

export async function listForMentor(userId: string) {
  const [current, past] = await Promise.all([
    Mentorship.find({ mentor: userId, status: { $in: ['active', 'paused'] } }).sort({ lastMessageAt: -1 }),
    Mentorship.find({ 'mentorHistory.mentor': userId, status: { $in: ['closed', 'cancelled'] } })
      .sort({ closedAt: -1 })
      .limit(20)
  ]);
  return {
    current: await summarize(current, 'mentor', userId, { activityFor: userId }),
    past: await summarize(past, 'mentor', undefined, { activityFor: userId })
  };
}

/** La file d'attente, les reprises (relais) en premier puis de la plus ancienne à la plus récente */
export async function listQueue(filters: { subject?: string; level?: string } = {}) {
  const q: Record<string, unknown> = { status: 'pending' };
  if (filters.subject) q.subject = filters.subject;
  if (filters.level) q.level = filters.level;
  const list = await Mentorship.find(q).sort({ createdAt: 1 }).limit(100);
  list.sort((a, b) => Number(b.mentorHistory.length > 0) - Number(a.mentorHistory.length > 0));
  return summarize(list, 'moderator');
}

export async function getMentorProfile(userId: string) {
  const [profile, load] = await Promise.all([
    MentorProfile.findOne({ user: userId }).lean<any>(),
    activeLoadByMentor([new mongoose.Types.ObjectId(userId)])
  ]);
  return {
    status: profile?.status || 'available',
    maxActive: profile?.maxActive || 3,
    subjects: profile?.subjects || [],
    levels: profile?.levels || [],
    bio: profile?.bio || '',
    charterAccepted: !!profile?.charterAcceptedAt && !!profile?.adultDeclared,
    charterAcceptedAt: iso(profile?.charterAcceptedAt),
    activeCount: load.get(userId) || 0
  };
}

/**
 * L'engagement d'un bénévole, chiffré et vérifiable — la matière de son
 * attestation de bénévolat (voir VolunteerCertificate). Pour un bénévole
 * étudiant, c'est la reconnaissance qui compte le plus : elle va sur un CV,
 * un dossier Parcoursup ou de master.
 */
export async function mentorEngagement(userId: string) {
  const oid = new mongoose.Types.ObjectId(userId);
  const [list, written] = await Promise.all([
    Mentorship.find({ 'mentorHistory.mentor': oid })
      .select('student subject status closure mentor mentorHistory closedAt')
      .lean<any[]>(),
    MentorshipMessage.aggregate<{ _id: mongoose.Types.ObjectId; n: number }>([
      { $match: { author: oid, authorRole: 'mentor', status: 'visible', kind: { $in: WRITTEN_KINDS } } },
      { $group: { _id: '$mentorship', n: { $sum: 1 } } }
    ])
  ]);
  const writtenIn = new Map(written.map((r) => [String(r._id), r.n]));

  const now = Date.now();
  const intervals: [number, number][] = [];
  let firstFrom: Date | null = null;
  const students = new Set<string>();
  const subjects = new Set<string>();
  for (const m of list) {
    const mine = (m.mentorHistory as { mentor: mongoose.Types.ObjectId; from: Date; to?: Date }[]).filter(
      (h) => String(h.mentor) === userId
    );
    if (!mine.length) continue;
    // Un suivi pris puis relâché sans un mot n'est pas un élève accompagné
    const inCharge = String(m.mentor) === userId && ['active', 'paused'].includes(m.status);
    if (!inCharge && !writtenIn.get(String(m._id))) continue;
    students.add(String(m.student));
    subjects.add(m.subject);
    for (const h of mine) {
      const from = new Date(h.from).getTime();
      const to = h.to ? new Date(h.to).getTime() : m.closedAt ? new Date(m.closedAt).getTime() : now;
      if (to > from) intervals.push([from, to]);
      if (!firstFrom || new Date(h.from) < firstFrom) firstFrom = new Date(h.from);
    }
  }

  // Durée d'engagement réelle : trois suivis menés en parallèle pendant
  // un mois font un mois, pas trois.
  intervals.sort((a, b) => a[0] - b[0]);
  let engagedMs = 0;
  let cursor = -Infinity;
  for (const [from, to] of intervals) {
    const start = Math.max(from, cursor);
    if (to > start) engagedMs += to - start;
    cursor = Math.max(cursor, to);
  }
  const days = Math.floor(engagedMs / 86400000);
  const weeks = engagedMs > 0 ? Math.max(1, Math.round(days / 7)) : 0;

  // Le bilan revient au bénévole en charge au moment de la clôture
  const closedByMe = list.filter((m) => String(m.mentor) === userId && m.status === 'closed');
  const completed = closedByMe.filter((m) => ['goal_reached', 'partial'].includes(m.closure?.outcome)).length;
  const goalReached = closedByMe.filter((m) => m.closure?.outcome === 'goal_reached').length;
  const helpful = closedByMe.filter((m) => m.closure?.studentFeedback === 'helpful').length;
  const feedbacks = closedByMe.filter((m) => !!m.closure?.studentFeedback).length;
  const active = list.filter((m) => String(m.mentor) === userId && ['active', 'paused'].includes(m.status)).length;
  const messages = written.reduce((n, r) => n + r.n, 0);

  const subjectList = [...subjects].sort();
  const lines: string[] = [];
  if (students.size) {
    lines.push(
      `Accompagnement personnalisé de ${students.size} élève${students.size > 1 ? 's' : ''} en ${subjectList.join(', ')}` +
        (weeks ? `, pendant ${weeks} semaine${weeks > 1 ? 's' : ''}` : '') + '.'
    );
  }
  if (completed) {
    lines.push(
      `${completed} suivi${completed > 1 ? 's' : ''} mené${completed > 1 ? 's' : ''} à terme` +
        (goalReached ? `, dont ${goalReached} avec l’objectif de l’élève atteint` : '') + '.'
    );
  }

  return {
    students: students.size,
    subjects: subjectList,
    active,
    completed,
    goalReached,
    helpful,
    feedbacks,
    messages,
    days,
    weeks,
    since: iso(firstFrom),
    certificateLines: lines
  };
}

// ─────────────────────────────────────────────────────────────
// Pilotage (modération)
// ─────────────────────────────────────────────────────────────

/** Suivis en cours, les plus préoccupants en premier (élève qui attend une réponse) */
export async function listOpenForAdmin() {
  const list = await Mentorship.find({ status: { $in: ['active', 'paused'] } }).sort({ lastMessageAt: -1 }).limit(200);
  const rows = await summarize(list, 'moderator');
  const waitingDays = (r: (typeof rows)[number]) => {
    if (!r.lastStudentActivityAt) return 0;
    const s = new Date(r.lastStudentActivityAt).getTime();
    const mt = r.lastMentorActivityAt ? new Date(r.lastMentorActivityAt).getTime() : 0;
    return s > mt ? Math.floor((Date.now() - s) / 86400000) : 0;
  };
  return rows
    .map((r) => ({ ...r, waitingForMentorDays: waitingDays(r) }))
    .sort((a, b) => b.waitingForMentorDays - a.waitingForMentorDays);
}

export async function listMentorsForAdmin() {
  const profiles = await MentorProfile.find({}).sort({ updatedAt: -1 }).limit(200).lean<any[]>();
  const [users, load] = await Promise.all([
    usersById(profiles.map((p) => p.user)),
    activeLoadByMentor(profiles.map((p) => p.user))
  ]);
  return profiles.map((p) => ({
    user: users.get(String(p.user)) || { id: String(p.user), username: '?' },
    status: p.status,
    maxActive: p.maxActive,
    activeCount: load.get(String(p.user)) || 0,
    subjects: p.subjects || [],
    levels: p.levels || [],
    charterAccepted: !!p.charterAcceptedAt && !!p.adultDeclared,
    charterAcceptedAt: iso(p.charterAcceptedAt)
  }));
}

export async function listBlockedMessages(limit = 40) {
  const msgs = await MentorshipMessage.find({ status: 'blocked' }).sort({ createdAt: -1 }).limit(limit).lean<any[]>();
  const users = await usersById(msgs.map((m) => m.author));
  return msgs.map((m) => ({
    id: m._id.toString(),
    mentorshipId: String(m.mentorship),
    author: users.get(String(m.author)) || null,
    authorRole: m.authorRole,
    text: m.text,
    reasons: m.blockedReasons || [],
    createdAt: iso(m.createdAt)
  }));
}

export async function adminStats() {
  const since = new Date(Date.now() - 30 * 86400000);
  const [byStatus, matched, mentors] = await Promise.all([
    Mentorship.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    Mentorship.find({ matchedAt: { $gte: since } }).select('createdAt matchedAt').lean<any[]>(),
    listMentorsForAdmin()
  ]);
  const count = (s: string) => byStatus.find((r) => r._id === s)?.n || 0;
  const waits = matched.map((m) => new Date(m.matchedAt).getTime() - new Date(m.createdAt).getTime()).filter((w) => w >= 0);
  const avgWaitHours = waits.length ? Math.round(waits.reduce((a, b) => a + b, 0) / waits.length / 3600000) : null;
  const ready = mentors.filter((m) => m.charterAccepted);
  const freeSeats = ready
    .filter((m) => m.status === 'available')
    .reduce((sum, m) => sum + Math.max(0, m.maxActive - m.activeCount), 0);
  const closedRecently = await Mentorship.countDocuments({ status: 'closed', closedAt: { $gte: since } });
  const firstContact = await firstContactStats();
  const successRecently = await Mentorship.countDocuments({ status: 'closed', closedAt: { $gte: since }, 'closure.outcome': 'goal_reached' });

  return {
    pending: count('pending'),
    active: count('active'),
    paused: count('paused'),
    closedLast30: closedRecently,
    goalReachedLast30: successRecently,
    matchedLast30: matched.length,
    avgWaitHours,
    mentorsReady: ready.length,
    mentorsAvailable: ready.filter((m) => m.status === 'available').length,
    freeSeats,
    firstContact
  };
}

/** Délai laissé à l'élève pour répondre avant de compter sa prise en charge comme « sans réponse » */
const FIRST_CONTACT_GRACE_DAYS = 3;

/**
 * Élèves qui n'ont jamais répondu après la prise en charge de leur demande,
 * mois par mois (mois de la prise en charge). Sert à mesurer l'effet des
 * e-mails automatiques : le taux doit baisser à partir de leur mise en place.
 */
async function firstContactStats() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - 3, 1);
  const until = new Date(now.getTime() - FIRST_CONTACT_GRACE_DAYS * 86400000);
  const matched = await Mentorship.find({ matchedAt: { $gte: start, $lte: until } })
    .select('_id matchedAt')
    .lean<{ _id: mongoose.Types.ObjectId; matchedAt: Date }[]>();

  const [lastStudent, autoEmails] = await Promise.all([
    matched.length
      ? MentorshipMessage.aggregate<{ _id: mongoose.Types.ObjectId; last: Date }>([
          { $match: { mentorship: { $in: matched.map((m) => m._id) }, authorRole: 'student', status: 'visible', kind: { $in: WRITTEN_KINDS } } },
          { $group: { _id: '$mentorship', last: { $max: '$createdAt' } } }
        ])
      : [],
    MentorshipMessage.aggregate<{ _id: string; n: number }>([
      { $match: { 'meta.event': 'email_auto', createdAt: { $gte: start } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: 'Europe/Paris' } }, n: { $sum: 1 } } }
    ])
  ]);
  const replied = new Map(lastStudent.map((r) => [r._id.toString(), r.last]));
  const monthKey = (d: Date) => d.toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit' }).slice(0, 7);

  const months = Array.from({ length: 4 }, (_, i) => monthKey(new Date(now.getFullYear(), now.getMonth() - 3 + i, 15)));
  return months.map((month) => {
    const ofMonth = matched.filter((m) => monthKey(m.matchedAt) === month);
    const silent = ofMonth.filter((m) => {
      const last = replied.get(m._id.toString());
      return !last || last <= m.matchedAt;
    }).length;
    return { month, matched: ofMonth.length, silent, autoEmails: autoEmails.find((r) => r._id === month)?.n || 0 };
  });
}
