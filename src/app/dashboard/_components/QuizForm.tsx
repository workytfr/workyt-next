'use client';

import { useState, useEffect, useRef } from 'react';
import EditingPresenceBanner from "@/components/ui/EditingPresenceBanner";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/Label';
import { Textarea } from '@/components/ui/Textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import {
    Plus, Trash2, Save, X, Calculator, Loader2, ChevronDown, ChevronUp,
    HelpCircle, Image, Lightbulb, GripVertical, ArrowRight, ArrowUp, ArrowDown,
    Code2, SlidersHorizontal, ListOrdered, Link2, CheckCircle2, Type, ToggleLeft,
    Copy, Clock, Target, MapPin, SquareDashedMousePointer, LineChart, Search
} from 'lucide-react';
import 'katex/dist/katex.min.css';
import { InlineMath, BlockMath } from '@/components/ui/KatexMath';
import SkillPicker from '@/components/ui/SkillPicker';
import ImageCanvas from '@/app/cours/_components/quiz/inputs/ImageCanvas';
import GraphInput from '@/app/cours/_components/quiz/inputs/GraphInput';

interface ICourse {
    _id: string;
    title: string;
    sections: { _id: string; title: string }[];
}

type QuestionType = 'QCM' | 'Réponse courte' | 'Vrai/Faux' | 'Texte à trous' | 'Classement' | 'Glisser-déposer' | 'Slider' | 'Code' | 'Point sur image' | 'Zone sur image' | 'Graphique';

interface Question {
    question: string;
    questionType: QuestionType;
    questionPic?: string;
    answerSelectionType: 'single' | 'multiple';
    answers: string[];
    correctAnswer: any;
    messageForCorrectAnswer?: string;
    messageForIncorrectAnswer?: string;
    explanation?: string;
    point: number;
}

interface QuizFormProps {
    sectionId?: string;
    onSave: (quiz: any) => void;
    onCancel: () => void;
    initialData?: any;
}

// Question type metadata for the selector
const QUESTION_TYPES: { value: QuestionType; label: string; icon: React.ReactNode; description: string; color: string }[] = [
    { value: 'QCM', label: 'QCM', icon: <CheckCircle2 className="w-4 h-4" />, description: 'Choix unique ou multiple parmi des options', color: 'bg-blue-50 text-blue-700 border-blue-200' },
    { value: 'Vrai/Faux', label: 'Vrai / Faux', icon: <ToggleLeft className="w-4 h-4" />, description: 'L\'élève choisit Vrai ou Faux', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    { value: 'Réponse courte', label: 'Réponse courte', icon: <Type className="w-4 h-4" />, description: 'L\'élève tape sa réponse (texte libre)', color: 'bg-purple-50 text-purple-700 border-purple-200' },
    { value: 'Classement', label: 'Classement', icon: <ListOrdered className="w-4 h-4" />, description: 'Remettre des éléments dans le bon ordre', color: 'bg-amber-50 text-amber-700 border-amber-200' },
    { value: 'Glisser-déposer', label: 'Glisser-déposer', icon: <Link2 className="w-4 h-4" />, description: 'Associer des paires (terme ↔ définition)', color: 'bg-pink-50 text-pink-700 border-pink-200' },
    { value: 'Slider', label: 'Slider / Estimation', icon: <SlidersHorizontal className="w-4 h-4" />, description: 'Donner une valeur numérique avec tolérance', color: 'bg-orange-50 text-orange-700 border-orange-200' },
    { value: 'Code', label: 'Compléter du code', icon: <Code2 className="w-4 h-4" />, description: 'Remplir les blancs dans du code source', color: 'bg-gray-100 text-gray-700 border-gray-300' },
    { value: 'Texte à trous', label: 'Texte à trous', icon: <Type className="w-4 h-4" />, description: 'Remplir les blancs dans un texte', color: 'bg-teal-50 text-teal-700 border-teal-200' },
    { value: 'Point sur image', label: 'Point sur image', icon: <MapPin className="w-4 h-4" />, description: 'Cliquer au bon endroit sur une image', color: 'bg-rose-50 text-rose-700 border-rose-200' },
    { value: 'Zone sur image', label: 'Zone sur image', icon: <SquareDashedMousePointer className="w-4 h-4" />, description: 'Entourer une région, noté au recouvrement', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    { value: 'Graphique', label: 'Graphique', icon: <LineChart className="w-4 h-4" />, description: 'Placer des points sur un repère cartésien', color: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
];

// Les formats les plus utilisés : proposés en premier quand on ajoute une question
const COMMON_TYPES: QuestionType[] = ['QCM', 'Vrai/Faux', 'Réponse courte', 'Texte à trous'];

/** Ce qui manque encore à une question (null si elle est prête). Ne bloque pas l'enregistrement. */
function questionIssue(q: Question): string | null {
    if (!q.question.trim()) return 'Énoncé à écrire';
    if (q.questionType === 'QCM') {
        if (q.answers.some(a => !a.trim())) return 'Option vide';
        if (q.answerSelectionType === 'multiple' && (!Array.isArray(q.correctAnswer) || q.correctAnswer.length === 0)) {
            return 'Aucune bonne réponse cochée';
        }
    }
    if (q.questionType === 'Réponse courte') {
        const alts = Array.isArray(q.correctAnswer) ? q.correctAnswer : [q.correctAnswer];
        if (!alts.some((a: any) => String(a ?? '').trim())) return 'Réponse attendue manquante';
    }
    if (q.questionType === 'Classement' && q.answers.some(a => !a.trim())) return 'Élément vide';
    return null;
}

function getTypeInfo(type: QuestionType) {
    return QUESTION_TYPES.find(t => t.value === type) || QUESTION_TYPES[0];
}

// Defaults when switching question type
function getDefaultsForType(type: QuestionType): Partial<Question> {
    switch (type) {
        case 'QCM':
            return { answers: ['', ''], correctAnswer: 0, answerSelectionType: 'single' };
        case 'Vrai/Faux':
            return { answers: [], correctAnswer: 'true', answerSelectionType: 'single' };
        case 'Réponse courte':
            return { answers: [], correctAnswer: '', answerSelectionType: 'single' };
        case 'Classement':
            return { answers: ['', '', ''], correctAnswer: [0, 1, 2], answerSelectionType: 'single' };
        case 'Glisser-déposer':
            return { answers: ['', '', '', ''], correctAnswer: ['', ''], answerSelectionType: 'single' };
        case 'Slider':
            return { answers: ['0', '100', '1', '', '5'], correctAnswer: 50, answerSelectionType: 'single' };
        case 'Code':
            return { answers: ['javascript', ''], correctAnswer: '', answerSelectionType: 'single' };
        case 'Texte à trous':
            return { answers: [''], correctAnswer: '', answerSelectionType: 'single' };
        case 'Point sur image':
            // answers[0] = URL de l'image ; correctAnswer = cible en % de l'image
            return { answers: [''], correctAnswer: { x: 50, y: 50, radius: 8 }, answerSelectionType: 'single' };
        case 'Zone sur image':
            return { answers: [''], correctAnswer: { x: 30, y: 30, w: 40, h: 40, minOverlap: 60 }, answerSelectionType: 'single' };
        case 'Graphique':
            // answers = [xMin, xMax, yMin, yMax, pas, tolérance]
            return { answers: ['-5', '5', '-5', '5', '1', '0.5'], correctAnswer: [], answerSelectionType: 'single' };
        default:
            return { answers: ['', ''], correctAnswer: 0, answerSelectionType: 'single' };
    }
}

export default function QuizForm({ sectionId: propSectionId, onSave, onCancel, initialData }: QuizFormProps) {
    const [title, setTitle] = useState(initialData?.title || '');
    const [description, setDescription] = useState(initialData?.description || '');
    const [questions, setQuestions] = useState<Question[]>(initialData?.questions || []);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [expandedQuestions, setExpandedQuestions] = useState<Set<number>>(new Set());
    const [showLatexHelp, setShowLatexHelp] = useState(false);
    // Choix du format d'une nouvelle question
    const [typePickerOpen, setTypePickerOpen] = useState(false);
    const [showAllTypes, setShowAllTypes] = useState(false);
    // Champs facultatifs ouverts à la main (image, explication) par question
    const [openExtras, setOpenExtras] = useState<Set<string>>(new Set());

    // Coin de depart du rectangle en cours de trace (question "Zone sur image").
    // Une ref plutot qu'un state : la valeur ne doit pas declencher de rendu,
    // elle ne sert qu'a calculer le rectangle pendant le glissement.
    const zoneDragStart = useRef<{ x: number; y: number } | null>(null);

    // Sélection cours/section
    const [courses, setCourses] = useState<ICourse[]>([]);
    const [loadingCourses, setLoadingCourses] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCourseId, setSelectedCourseId] = useState<string>('');
    const [selectedSectionId, setSelectedSectionId] = useState<string>(
        propSectionId || initialData?.sectionId?._id || initialData?.sectionId || ''
    );

    // Compétences liées
    const [competencies, setCompetencies] = useState<string[]>(initialData?.competencies || []);

    // Bonus / Malus temps
    const [timeBonusEnabled, setTimeBonusEnabled] = useState(initialData?.timeBonus?.enabled || false);
    const [timeBonusTarget, setTimeBonusTarget] = useState(initialData?.timeBonus?.targetTime ? Math.floor(initialData.timeBonus.targetTime / 60) : 2);
    const [timeBonusPercent, setTimeBonusPercent] = useState(initialData?.timeBonus?.bonusPercent || 15);
    const [timePenaltyEnabled, setTimePenaltyEnabled] = useState(initialData?.timePenalty?.enabled || false);
    const [timePenaltyMax, setTimePenaltyMax] = useState(initialData?.timePenalty?.maxTime ? Math.floor(initialData.timePenalty.maxTime / 60) : 10);
    const [timePenaltyPerMin, setTimePenaltyPerMin] = useState(initialData?.timePenalty?.penaltyPercentPerMin || 5);
    const [timePenaltyMaxPercent, setTimePenaltyMaxPercent] = useState(initialData?.timePenalty?.maxPenaltyPercent || 50);

    const needsCourseSelection = !propSectionId;

    useEffect(() => {
        if (!needsCourseSelection) return;
        async function fetchCourses() {
            setLoadingCourses(true);
            try {
                const res = await fetch('/api/courses?limit=200');
                if (!res.ok) throw new Error(await res.text());
                const data = await res.json();
                const loadedCourses = data.courses || [];
                setCourses(loadedCourses);
                if (initialData?.sectionId) {
                    const sId = initialData.sectionId?._id || initialData.sectionId;
                    for (const course of loadedCourses) {
                        if (course.sections.some((s: any) => s._id === sId)) {
                            setSelectedCourseId(course._id);
                            break;
                        }
                    }
                }
            } catch (error) {
                console.error('Erreur lors du chargement des cours :', error);
            } finally {
                setLoadingCourses(false);
            }
        }
        fetchCourses();
    }, [needsCourseSelection]);

    const filteredCourses = searchQuery.trim()
        ? courses.filter(c => c.title.toLowerCase().includes(searchQuery.toLowerCase()))
        : courses;

    const selectedCourse = courses.find(c => c._id === selectedCourseId);

    // Une seule question ouverte à la fois : on se concentre sur celle qu'on écrit
    const toggleQuestion = (index: number) => {
        setExpandedQuestions(prev => (prev.has(index) ? new Set() : new Set([index])));
    };

    const addQuestion = (type: QuestionType) => {
        const newQuestion: Question = {
            question: '',
            questionType: type,
            answerSelectionType: 'single',
            answers: ['', ''],
            correctAnswer: 0,
            point: 1,
            ...getDefaultsForType(type),
        };
        setQuestions([...questions, newQuestion]);
        setExpandedQuestions(new Set([questions.length]));
        setTypePickerOpen(false);
        setShowAllTypes(false);
    };

    const duplicateQuestion = (index: number) => {
        const original = questions[index];
        const copy: Question = JSON.parse(JSON.stringify(original));
        const newQuestions = [...questions];
        newQuestions.splice(index + 1, 0, copy);
        setQuestions(newQuestions);
        setExpandedQuestions(new Set([index + 1]));
    };

    const removeQuestion = (index: number) => {
        if (questions[index].question.trim() && !confirm('Supprimer cette question ?')) return;
        setQuestions(questions.filter((_, i) => i !== index));
        setExpandedQuestions(prev => {
            const next = new Set<number>();
            prev.forEach(i => {
                if (i < index) next.add(i);
                else if (i > index) next.add(i - 1);
            });
            return next;
        });
    };

    const updateQuestion = (index: number, field: keyof Question, value: any) => {
        const updatedQuestions = [...questions];
        updatedQuestions[index] = { ...updatedQuestions[index], [field]: value };
        setQuestions(updatedQuestions);
    };

    const changeQuestionType = (index: number, newType: QuestionType) => {
        const current = questions[index];
        if (current.questionType === newType) return;
        const hasAnswers = current.answers.some(a => String(a).trim()) || (typeof current.correctAnswer === 'string' && current.correctAnswer.trim());
        if (hasAnswers && !confirm('Changer de format efface les réponses déjà saisies pour cette question. Continuer ?')) return;
        const updatedQuestions = [...questions];
        const defaults = getDefaultsForType(newType);
        updatedQuestions[index] = {
            ...updatedQuestions[index],
            questionType: newType,
            ...defaults,
        };
        setQuestions(updatedQuestions);
    };

    const addAnswer = (questionIndex: number) => {
        const updatedQuestions = [...questions];
        updatedQuestions[questionIndex].answers.push('');
        setQuestions(updatedQuestions);
    };

    const removeAnswer = (questionIndex: number, answerIndex: number) => {
        const updatedQuestions = [...questions];
        updatedQuestions[questionIndex].answers.splice(answerIndex, 1);
        setQuestions(updatedQuestions);
    };

    const updateAnswer = (questionIndex: number, answerIndex: number, value: string) => {
        const updatedQuestions = [...questions];
        updatedQuestions[questionIndex].answers[answerIndex] = value;
        setQuestions(updatedQuestions);
    };

    const renderLatexPreview = (text: string) => {
        if (!text) return null;
        const parts = text.split(/(\$\$.*?\$\$|\$.*?\$)/g);
        return parts.map((part, index) => {
            if (part.startsWith('$$') && part.endsWith('$$')) {
                return <div key={index} className="my-1"><BlockMath math={part.slice(2, -2)} /></div>;
            } else if (part.startsWith('$') && part.endsWith('$')) {
                return <span key={index}><InlineMath math={part.slice(1, -1)} /></span>;
            }
            return <span key={index}>{part}</span>;
        });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (missing.length > 0) return;
        setIsSubmitting(true);
        try {
            onSave({
                title,
                description,
                sectionId: selectedSectionId,
                questions,
                competencies,
                timeBonus: {
                    enabled: timeBonusEnabled,
                    targetTime: timeBonusTarget * 60, // convert minutes to seconds
                    bonusPercent: timeBonusPercent
                },
                timePenalty: {
                    enabled: timePenaltyEnabled,
                    maxTime: timePenaltyMax * 60, // convert minutes to seconds
                    penaltyPercentPerMin: timePenaltyPerMin,
                    maxPenaltyPercent: timePenaltyMaxPercent
                }
            });
        } catch (error) {
            console.error('Erreur lors de la sauvegarde:', error);
            alert('Erreur lors de la sauvegarde du quiz');
        } finally {
            setIsSubmitting(false);
        }
    };

    const totalPoints = questions.reduce((sum, q) => sum + (q.point || 0), 0);

    // Ce qui empêche d'enregistrer, dit en clair à côté du bouton
    const missing: string[] = [];
    if (!title.trim()) missing.push('un titre');
    if (!selectedSectionId) missing.push('une section');
    if (questions.length === 0) missing.push('au moins une question');
    const incomplete = questions.filter(q => questionIssue(q)).length;

    // Options avancées : ouvertes d'office si le quiz en utilise déjà
    const usesAdvanced = !!description || competencies.length > 0 || timeBonusEnabled || timePenaltyEnabled;
    const toggleExtra = (key: string) =>
        setOpenExtras(prev => {
            const next = new Set(prev);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });

    // ===== QUESTION TYPE-SPECIFIC FORMS =====

    const renderQCMFields = (question: Question, index: number) => (
        <div className="space-y-4">
            {/* Selection type */}
            <div className="flex items-center gap-3 p-3 bg-blue-50/50 rounded-lg border border-blue-100">
                <Label className="text-sm text-blue-700 font-medium whitespace-nowrap">Mode :</Label>
                <Select
                    value={question.answerSelectionType}
                    onValueChange={(value: any) => updateQuestion(index, 'answerSelectionType', value)}
                >
                    <SelectTrigger className="h-8 bg-white border-blue-200">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="single">Une seule bonne réponse</SelectItem>
                        <SelectItem value="multiple">Plusieurs bonnes réponses</SelectItem>
                    </SelectContent>
                </Select>
            </div>

            {/* Answers */}
            <div>
                <div className="flex items-center justify-between mb-2">
                    <Label className="text-sm font-medium">
                        Réponses
                        <span className="text-xs text-gray-400 font-normal ml-2">
                            {question.answerSelectionType === 'single' ? 'Sélectionnez la bonne réponse' : 'Cochez les bonnes réponses'}
                        </span>
                    </Label>
                    <Button type="button" variant="outline" size="sm" onClick={() => addAnswer(index)} className="h-7 text-xs">
                        <Plus className="h-3 w-3 mr-1" />
                        Option
                    </Button>
                </div>
                <div className="space-y-2">
                    {question.answers.map((answer, answerIndex) => {
                        const isCorrect = question.answerSelectionType === 'single'
                            ? question.correctAnswer === answerIndex
                            : Array.isArray(question.correctAnswer) && question.correctAnswer.includes(answerIndex);
                        return (
                            <div key={answerIndex} className={`flex items-center gap-2 p-2 rounded-lg border-2 transition-colors ${isCorrect ? 'border-emerald-300 bg-emerald-50/50' : 'border-gray-200 bg-white'}`}>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (question.answerSelectionType === 'single') {
                                            updateQuestion(index, 'correctAnswer', answerIndex);
                                        } else {
                                            const curr = Array.isArray(question.correctAnswer) ? question.correctAnswer : [];
                                            updateQuestion(index, 'correctAnswer',
                                                curr.includes(answerIndex)
                                                    ? curr.filter((i: number) => i !== answerIndex)
                                                    : [...curr, answerIndex]
                                            );
                                        }
                                    }}
                                    className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${isCorrect ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-gray-300 hover:border-gray-400'}`}
                                >
                                    {isCorrect && <CheckCircle2 className="w-3.5 h-3.5" />}
                                </button>
                                <Input
                                    value={answer}
                                    onChange={(e) => updateAnswer(index, answerIndex, e.target.value)}
                                    placeholder={`Option ${answerIndex + 1}`}
                                    className="h-8 border-0 bg-transparent shadow-none focus-visible:ring-0 text-sm"
                                />
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => removeAnswer(index, answerIndex)}
                                    disabled={question.answers.length <= 2}
                                    className="h-7 w-7 p-0 text-gray-400 hover:text-red-500"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </Button>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );

    const renderVraiFauxFields = (question: Question, index: number) => (
        <div>
            <Label className="text-sm font-medium mb-2 block">La bonne réponse est :</Label>
            <div className="grid grid-cols-2 gap-3">
                {[{ val: 'true', label: 'Vrai' }, { val: 'false', label: 'Faux' }].map(({ val, label }) => {
                    const isSelected = String(question.correctAnswer) === val;
                    return (
                        <button
                            key={val}
                            type="button"
                            onClick={() => updateQuestion(index, 'correctAnswer', val)}
                            className={`p-4 rounded-xl border-2 text-center font-medium transition-all ${isSelected
                                ? val === 'true'
                                    ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
                                    : 'border-red-400 bg-red-50 text-red-700'
                                : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'
                                }`}
                        >
                            {label}
                        </button>
                    );
                })}
            </div>
        </div>
    );

    const renderReponseCourteFields = (question: Question, index: number) => {
        // Support array of alternatives or single string
        const alternatives: string[] = Array.isArray(question.correctAnswer)
            ? question.correctAnswer
            : question.correctAnswer ? [question.correctAnswer] : [''];

        const updateAlternative = (altIndex: number, value: string) => {
            const newAlts = [...alternatives];
            newAlts[altIndex] = value;
            // Store as array if multiple, string if single
            updateQuestion(index, 'correctAnswer', newAlts.length === 1 ? newAlts[0] : newAlts);
        };

        const addAlternative = () => {
            const newAlts = [...alternatives, ''];
            updateQuestion(index, 'correctAnswer', newAlts);
        };

        const removeAlternative = (altIndex: number) => {
            const newAlts = alternatives.filter((_: any, i: number) => i !== altIndex);
            updateQuestion(index, 'correctAnswer', newAlts.length === 1 ? newAlts[0] : newAlts);
        };

        return (
            <div className="space-y-3">
                <div className="p-3 bg-purple-50 rounded-lg border border-purple-200">
                    <p className="text-xs text-purple-700 flex items-center gap-1.5">
                        <HelpCircle className="w-3.5 h-3.5 flex-shrink-0" />
                        La comparaison est tolérante : elle ignore les accents, la ponctuation, les majuscules et les espaces multiples. Vous pouvez ajouter des réponses alternatives.
                    </p>
                </div>
                <div>
                    <div className="flex items-center justify-between mb-2">
                        <Label className="text-sm font-medium">
                            Réponse{alternatives.length > 1 ? 's' : ''} acceptée{alternatives.length > 1 ? 's' : ''}
                        </Label>
                        <Button type="button" variant="outline" size="sm" onClick={addAlternative} className="h-7 text-xs">
                            <Plus className="h-3 w-3 mr-1" />
                            Alternative
                        </Button>
                    </div>
                    <div className="space-y-2">
                        {alternatives.map((alt: string, altIndex: number) => (
                            <div key={altIndex} className="flex items-center gap-2">
                                {alternatives.length > 1 && (
                                    <span className="text-xs text-gray-400 w-5 flex-shrink-0 text-center">{altIndex + 1}.</span>
                                )}
                                <Input
                                    value={alt}
                                    onChange={(e) => updateAlternative(altIndex, e.target.value)}
                                    placeholder={altIndex === 0 ? "Réponse principale (ex: Déclaration des Droits de l'Homme)" : "Réponse alternative (ex: DDHC)"}
                                    className="text-sm flex-1"
                                />
                                {alternatives.length > 1 && (
                                    <Button
                                        type="button" variant="ghost" size="sm"
                                        onClick={() => removeAlternative(altIndex)}
                                        className="h-7 w-7 p-0 text-gray-400 hover:text-red-500"
                                    >
                                        <X className="h-3.5 w-3.5" />
                                    </Button>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    };

    const renderClassementFields = (question: Question, index: number) => (
        <div className="space-y-3">
            <div className="p-3 bg-amber-50 rounded-lg border border-amber-200">
                <p className="text-xs text-amber-700 flex items-center gap-1.5">
                    <HelpCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    Ajoutez les éléments <strong>dans le bon ordre</strong>. L'élève les verra mélangés et devra les remettre en ordre.
                </p>
            </div>
            <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">Éléments (dans l'ordre correct)</Label>
                <Button type="button" variant="outline" size="sm" onClick={() => {
                    addAnswer(index);
                    // Update correctAnswer to include new index
                    const newCorrect = [...(Array.isArray(question.correctAnswer) ? question.correctAnswer : []), question.answers.length];
                    updateQuestion(index, 'correctAnswer', newCorrect);
                }} className="h-7 text-xs">
                    <Plus className="h-3 w-3 mr-1" />
                    Élément
                </Button>
            </div>
            <div className="space-y-2">
                {question.answers.map((answer, answerIndex) => (
                    <div key={answerIndex} className="flex items-center gap-2 p-2 rounded-lg border border-gray-200 bg-white">
                        <GripVertical className="w-4 h-4 text-gray-300 flex-shrink-0" />
                        <span className="w-6 h-6 rounded-full bg-amber-100 flex items-center justify-center text-xs font-bold text-amber-700 flex-shrink-0">
                            {answerIndex + 1}
                        </span>
                        <Input
                            value={answer}
                            onChange={(e) => updateAnswer(index, answerIndex, e.target.value)}
                            placeholder={`Élément ${answerIndex + 1}`}
                            className="h-8 border-0 bg-transparent shadow-none focus-visible:ring-0 text-sm"
                        />
                        <Button
                            type="button" variant="ghost" size="sm"
                            onClick={() => {
                                removeAnswer(index, answerIndex);
                                const newCorrect = question.answers.slice(0, -1).map((_: any, i: number) => i);
                                updateQuestion(index, 'correctAnswer', newCorrect);
                            }}
                            disabled={question.answers.length <= 2}
                            className="h-7 w-7 p-0 text-gray-400 hover:text-red-500"
                        >
                            <X className="h-3.5 w-3.5" />
                        </Button>
                    </div>
                ))}
            </div>
        </div>
    );

    const renderGlisserDeposerFields = (question: Question, index: number) => {
        const halfLen = Math.ceil(question.answers.length / 2);
        const leftItems = question.answers.slice(0, halfLen);
        const rightItems = question.answers.slice(halfLen);
        const correctPairs: string[] = Array.isArray(question.correctAnswer) ? question.correctAnswer : [];

        const addPair = () => {
            const updated = [...questions];
            const q = updated[index];
            const newLeft = [...q.answers.slice(0, halfLen), ''];
            const newRight = [...q.answers.slice(halfLen), ''];
            q.answers = [...newLeft, ...newRight];
            q.correctAnswer = [...correctPairs, ''];
            setQuestions(updated);
        };

        const removePair = (pairIndex: number) => {
            const updated = [...questions];
            const q = updated[index];
            const left = q.answers.slice(0, halfLen).filter((_: any, i: number) => i !== pairIndex);
            const right = q.answers.slice(halfLen).filter((_: any, i: number) => i !== pairIndex);
            q.answers = [...left, ...right];
            q.correctAnswer = correctPairs.filter((_: any, i: number) => i !== pairIndex);
            setQuestions(updated);
        };

        const updateLeft = (pairIndex: number, value: string) => {
            const updated = [...questions];
            const q = updated[index];
            const left = q.answers.slice(0, halfLen);
            const right = q.answers.slice(halfLen);
            left[pairIndex] = value;
            q.answers = [...left, ...right];
            setQuestions(updated);
        };

        const updateRight = (pairIndex: number, value: string) => {
            const updated = [...questions];
            const q = updated[index];
            const left = q.answers.slice(0, halfLen);
            const right = q.answers.slice(halfLen);
            right[pairIndex] = value;
            q.answers = [...left, ...right];
            // Also update correctAnswer
            const newCorrect = [...correctPairs];
            newCorrect[pairIndex] = value;
            q.correctAnswer = newCorrect;
            setQuestions(updated);
        };

        return (
            <div className="space-y-3">
                <div className="p-3 bg-pink-50 rounded-lg border border-pink-200">
                    <p className="text-xs text-pink-700 flex items-center gap-1.5">
                        <HelpCircle className="w-3.5 h-3.5 flex-shrink-0" />
                        Définissez des paires. L'élève verra les éléments de gauche et devra les associer aux éléments de droite (mélangés).
                    </p>
                </div>
                <div className="flex items-center justify-between">
                    <Label className="text-sm font-medium">Paires d'association</Label>
                    <Button type="button" variant="outline" size="sm" onClick={addPair} className="h-7 text-xs">
                        <Plus className="h-3 w-3 mr-1" />
                        Paire
                    </Button>
                </div>
                <div className="space-y-2">
                    {leftItems.map((leftItem, pairIndex) => (
                        <div key={pairIndex} className="flex items-center gap-2 p-2 rounded-lg border border-gray-200 bg-white">
                            <span className="w-5 h-5 rounded-full bg-pink-100 flex items-center justify-center text-xs font-bold text-pink-700 flex-shrink-0">
                                {pairIndex + 1}
                            </span>
                            <Input
                                value={leftItem}
                                onChange={(e) => updateLeft(pairIndex, e.target.value)}
                                placeholder="Terme"
                                className="h-8 border-gray-200 text-sm flex-1"
                            />
                            <ArrowRight className="w-4 h-4 text-gray-300 flex-shrink-0" />
                            <Input
                                value={rightItems[pairIndex] || ''}
                                onChange={(e) => updateRight(pairIndex, e.target.value)}
                                placeholder="Définition"
                                className="h-8 border-gray-200 text-sm flex-1"
                            />
                            <Button
                                type="button" variant="ghost" size="sm"
                                onClick={() => removePair(pairIndex)}
                                disabled={leftItems.length <= 2}
                                className="h-7 w-7 p-0 text-gray-400 hover:text-red-500"
                            >
                                <X className="h-3.5 w-3.5" />
                            </Button>
                        </div>
                    ))}
                </div>
            </div>
        );
    };

    // --- Questions visuelles ------------------------------------------------
    // L'auteur pose la reponse attendue sur le meme support que celui presente
    // a l'eleve : l'image (answers[0]) ou le repere (answers = reglages), et la
    // cible dans correctAnswer, en pourcentages ou en unites du repere.

    const updateAnswerSlot = (index: number, slot: number, value: string) => {
        const updated = [...questions];
        const q = updated[index];
        while (q.answers.length <= slot) q.answers.push('');
        q.answers[slot] = value;
        setQuestions(updated);
    };

    const updateCorrect = (index: number, value: any) => {
        const updated = [...questions];
        updated[index].correctAnswer = value;
        setQuestions(updated);
    };

    const renderImageUrlField = (question: Question, index: number) => (
        <div>
            <Label className="text-xs text-gray-500 mb-1.5 flex items-center gap-1">
                {/* `Image` est ici l'icône lucide, pas un <img> : la règle
                    jsx-a11y se fie au nom du composant et se trompe de cible. */}
                {/* eslint-disable-next-line jsx-a11y/alt-text */}
                <Image className="w-3 h-3" aria-hidden="true" />
                Image support de la question (URL)
            </Label>
            <Input
                value={question.answers[0] || ''}
                onChange={(e) => updateAnswerSlot(index, 0, e.target.value)}
                placeholder="https://exemple.com/schema.png"
                className="h-8 text-sm"
            />
        </div>
    );

    const renderPinFields = (question: Question, index: number) => {
        const imageUrl = question.answers[0] || '';
        const target = (question.correctAnswer && typeof question.correctAnswer === 'object')
            ? question.correctAnswer
            : { x: 50, y: 50, radius: 8 };

        return (
            <div className="space-y-4">
                <div className="p-3 bg-rose-50 rounded-lg border border-rose-200">
                    <p className="text-xs text-rose-700 flex items-center gap-1.5">
                        <HelpCircle className="w-3.5 h-3.5 flex-shrink-0" />
                        Cliquez sur l&apos;apercu pour placer la cible. La reponse est juste si
                        l&apos;eleve clique dans le cercle de tolerance.
                    </p>
                </div>

                {renderImageUrlField(question, index)}

                {imageUrl ? (
                    <>
                        <ImageCanvas
                            src={imageUrl}
                            alt="Apercu de la question"
                            onPoint={(point) => updateCorrect(index, { ...target, ...point })}
                        >
                            <span
                                style={{
                                    left: `${target.x}%`,
                                    top: `${target.y}%`,
                                    width: `${target.radius * 2}%`,
                                    aspectRatio: '1',
                                }}
                                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-emerald-500 bg-emerald-400/20 pointer-events-none"
                            />
                            <span
                                style={{ left: `${target.x}%`, top: `${target.y}%` }}
                                className="absolute -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-emerald-600 pointer-events-none"
                            />
                        </ImageCanvas>

                        <div>
                            <Label className="text-xs text-gray-500">
                                Rayon de tolerance : {target.radius} % de l&apos;image
                            </Label>
                            <input
                                type="range"
                                min={1}
                                max={40}
                                step={1}
                                value={target.radius}
                                onChange={(e) =>
                                    updateCorrect(index, { ...target, radius: parseInt(e.target.value, 10) })
                                }
                                className="w-full accent-orange-500"
                            />
                        </div>
                    </>
                ) : (
                    <p className="text-xs text-gray-400">
                        Renseignez une URL d&apos;image pour placer la cible.
                    </p>
                )}
            </div>
        );
    };

    const renderZoneFields = (question: Question, index: number) => {
        const imageUrl = question.answers[0] || '';
        const zone = (question.correctAnswer && typeof question.correctAnswer === 'object')
            ? question.correctAnswer
            : { x: 30, y: 30, w: 40, h: 40, minOverlap: 60 };

        return (
            <div className="space-y-4">
                <div className="p-3 bg-indigo-50 rounded-lg border border-indigo-200">
                    <p className="text-xs text-indigo-700 flex items-center gap-1.5">
                        <HelpCircle className="w-3.5 h-3.5 flex-shrink-0" />
                        Tracez la zone attendue sur l&apos;apercu. La note depend du recouvrement
                        entre le rectangle de l&apos;eleve et celui-ci : entourer toute
                        l&apos;image ne suffit donc pas.
                    </p>
                </div>

                {renderImageUrlField(question, index)}

                {imageUrl ? (
                    <>
                        <ImageCanvas
                            src={imageUrl}
                            alt="Apercu de la question"
                            onDragStart={(point) => {
                                zoneDragStart.current = point;
                            }}
                            onDragMove={(point) => {
                                const start = zoneDragStart.current;
                                if (!start) return;
                                updateCorrect(index, {
                                    ...zone,
                                    x: Math.min(start.x, point.x),
                                    y: Math.min(start.y, point.y),
                                    w: Math.abs(point.x - start.x),
                                    h: Math.abs(point.y - start.y),
                                });
                            }}
                            onDragEnd={() => {
                                zoneDragStart.current = null;
                            }}
                        >
                            {zone.w > 0 && zone.h > 0 && (
                                <span
                                    style={{
                                        left: `${zone.x}%`,
                                        top: `${zone.y}%`,
                                        width: `${zone.w}%`,
                                        height: `${zone.h}%`,
                                    }}
                                    className="absolute border-2 border-emerald-500 bg-emerald-400/20 rounded pointer-events-none"
                                />
                            )}
                        </ImageCanvas>

                        <div>
                            <Label className="text-xs text-gray-500">
                                Recouvrement minimal exige : {zone.minOverlap} %
                            </Label>
                            <input
                                type="range"
                                min={20}
                                max={95}
                                step={5}
                                value={zone.minOverlap}
                                onChange={(e) =>
                                    updateCorrect(index, { ...zone, minOverlap: parseInt(e.target.value, 10) })
                                }
                                className="w-full accent-orange-500"
                            />
                            <p className="text-[11px] text-gray-400 mt-1">
                                60 % convient pour une region bien delimitee ; descendez vers 40 %
                                si la frontiere est floue.
                            </p>
                        </div>
                    </>
                ) : (
                    <p className="text-xs text-gray-400">
                        Renseignez une URL d&apos;image pour tracer la zone.
                    </p>
                )}
            </div>
        );
    };

    const renderGraphFields = (question: Question, index: number) => {
        const answers = question.answers.length >= 6
            ? question.answers
            : ['-5', '5', '-5', '5', '1', '0.5'];
        const fields: { slot: number; label: string }[] = [
            { slot: 0, label: 'x minimum' },
            { slot: 1, label: 'x maximum' },
            { slot: 2, label: 'y minimum' },
            { slot: 3, label: 'y maximum' },
            { slot: 4, label: 'Pas de la grille' },
            { slot: 5, label: 'Tolerance' },
        ];

        return (
            <div className="space-y-4">
                <div className="p-3 bg-cyan-50 rounded-lg border border-cyan-200">
                    <p className="text-xs text-cyan-700 flex items-center gap-1.5">
                        <HelpCircle className="w-3.5 h-3.5 flex-shrink-0" />
                        Placez les points attendus sur le repere ci-dessous. L&apos;ordre dans
                        lequel l&apos;eleve les pose n&apos;a pas d&apos;importance.
                    </p>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {fields.map(({ slot, label }) => (
                        <div key={slot}>
                            <Label className="text-xs text-gray-500">{label}</Label>
                            <Input
                                type="number"
                                value={answers[slot]}
                                onChange={(e) => updateAnswerSlot(index, slot, e.target.value)}
                                className="h-8 text-sm"
                            />
                        </div>
                    ))}
                </div>

                <GraphInput
                    question={{ ...question, answers } as any}
                    value={Array.isArray(question.correctAnswer) ? question.correctAnswer : []}
                    onChange={(points: any) => updateCorrect(index, points)}
                />
            </div>
        );
    };

    const renderSliderFields = (question: Question, index: number) => {
        // answers[0]=min, [1]=max, [2]=step, [3]=unit, [4]=tolerance
        const answers = question.answers.length >= 5 ? question.answers : ['0', '100', '1', '', '5'];

        const updateSliderField = (fieldIndex: number, value: string) => {
            const updated = [...questions];
            const q = updated[index];
            while (q.answers.length < 5) q.answers.push('');
            q.answers[fieldIndex] = value;
            setQuestions(updated);
        };

        return (
            <div className="space-y-4">
                <div className="p-3 bg-orange-50 rounded-lg border border-orange-200">
                    <p className="text-xs text-orange-700 flex items-center gap-1.5">
                        <HelpCircle className="w-3.5 h-3.5 flex-shrink-0" />
                        L'élève déplace un curseur pour donner sa réponse. Définissez les bornes et la tolérance acceptée.
                    </p>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    <div>
                        <Label className="text-xs text-gray-500">Minimum</Label>
                        <Input
                            type="number"
                            value={answers[0]}
                            onChange={(e) => updateSliderField(0, e.target.value)}
                            placeholder="0"
                            className="h-8 text-sm"
                        />
                    </div>
                    <div>
                        <Label className="text-xs text-gray-500">Maximum</Label>
                        <Input
                            type="number"
                            value={answers[1]}
                            onChange={(e) => updateSliderField(1, e.target.value)}
                            placeholder="100"
                            className="h-8 text-sm"
                        />
                    </div>
                    <div>
                        <Label className="text-xs text-gray-500">Pas (incrément)</Label>
                        <Input
                            type="number"
                            value={answers[2]}
                            onChange={(e) => updateSliderField(2, e.target.value)}
                            placeholder="1"
                            className="h-8 text-sm"
                        />
                    </div>
                    <div>
                        <Label className="text-xs text-gray-500">Unité (optionnel)</Label>
                        <Input
                            value={answers[3]}
                            onChange={(e) => updateSliderField(3, e.target.value)}
                            placeholder="km, °C, %..."
                            className="h-8 text-sm"
                        />
                    </div>
                    <div>
                        <Label className="text-xs text-gray-500">Tolérance (±)</Label>
                        <Input
                            type="number"
                            value={answers[4]}
                            onChange={(e) => updateSliderField(4, e.target.value)}
                            placeholder="5"
                            className="h-8 text-sm"
                        />
                    </div>
                    <div>
                        <Label className="text-xs text-gray-500 font-medium">Valeur correcte</Label>
                        <Input
                            type="number"
                            value={question.correctAnswer ?? ''}
                            onChange={(e) => updateQuestion(index, 'correctAnswer', parseFloat(e.target.value) || 0)}
                            placeholder="50"
                            className="h-8 text-sm border-emerald-300 bg-emerald-50/50"
                        />
                    </div>
                </div>
                {answers[0] && answers[1] && question.correctAnswer !== undefined && (
                    <div className="p-3 bg-gray-50 rounded-lg text-xs text-gray-600">
                        Aperçu : L'élève choisira une valeur entre <strong>{answers[0]}{answers[3]}</strong> et <strong>{answers[1]}{answers[3]}</strong>.
                        Réponse acceptée : <strong>{Number(question.correctAnswer) - Number(answers[4] || 0)}{answers[3]}</strong> à <strong>{Number(question.correctAnswer) + Number(answers[4] || 0)}{answers[3]}</strong>
                    </div>
                )}
            </div>
        );
    };

    const renderTexteATrousFields = (question: Question, index: number) => {
        const template = question.answers[0] || '';
        const blankCount = (template.match(/\{\{blank\}\}/g) || []).length;

        const updateTemplate = (value: string) => {
            const updated = [...questions];
            updated[index].answers[0] = value;
            setQuestions(updated);
        };

        return (
            <div className="space-y-4">
                <div className="p-3 bg-teal-50 rounded-lg border border-teal-200">
                    <p className="text-xs text-teal-700 flex items-center gap-1.5">
                        <HelpCircle className="w-3.5 h-3.5 flex-shrink-0" />
                        Écrivez le texte et utilisez <code className="bg-teal-100 px-1 rounded font-mono text-[10px]">{'{{blank}}'}</code> pour marquer les trous à compléter.
                    </p>
                </div>
                <div>
                    <Label className="text-xs text-gray-500">
                        Texte à trous
                        <span className="text-gray-400 font-normal ml-1">
                            ({blankCount} trou{blankCount > 1 ? 's' : ''} détecté{blankCount > 1 ? 's' : ''})
                        </span>
                    </Label>
                    <Textarea
                        value={template}
                        onChange={(e) => updateTemplate(e.target.value)}
                        placeholder={`La capitale de la France est {{blank}} et elle se trouve en {{blank}}.`}
                        className="min-h-[100px] text-sm"
                    />
                </div>
                <div>
                    <Label className="text-xs text-gray-500 font-medium">
                        {blankCount > 1 ? `Réponses attendues (${blankCount} valeurs)` : 'Réponse attendue'}
                    </Label>
                    {blankCount > 1 ? (
                        <div className="space-y-2">
                            {Array.from({ length: blankCount }).map((_, blankIdx) => {
                                const correctArr = Array.isArray(question.correctAnswer) ? question.correctAnswer : [question.correctAnswer || ''];
                                return (
                                    <div key={blankIdx} className="flex items-center gap-2">
                                        <span className="text-xs text-gray-400 w-16 flex-shrink-0">Trou {blankIdx + 1} :</span>
                                        <Input
                                            value={correctArr[blankIdx] || ''}
                                            onChange={(e) => {
                                                const newArr = [...correctArr];
                                                while (newArr.length <= blankIdx) newArr.push('');
                                                newArr[blankIdx] = e.target.value;
                                                updateQuestion(index, 'correctAnswer', newArr);
                                            }}
                                            placeholder={`Valeur du trou ${blankIdx + 1}`}
                                            className="h-8 text-sm border-emerald-300 bg-emerald-50/50"
                                        />
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <Input
                            value={typeof question.correctAnswer === 'string' ? question.correctAnswer : ''}
                            onChange={(e) => updateQuestion(index, 'correctAnswer', e.target.value)}
                            placeholder="La réponse attendue"
                            className="h-8 text-sm border-emerald-300 bg-emerald-50/50"
                        />
                    )}
                </div>
            </div>
        );
    };

    const renderCodeFields = (question: Question, index: number) => {
        const language = question.answers[0] || 'javascript';
        const template = question.answers[1] || '';
        const blankCount = (template.match(/\{\{blank\}\}/g) || []).length;

        const updateCodeField = (fieldIndex: number, value: string) => {
            const updated = [...questions];
            const q = updated[index];
            while (q.answers.length < 2) q.answers.push('');
            q.answers[fieldIndex] = value;
            setQuestions(updated);
        };

        return (
            <div className="space-y-4">
                <div className="p-3 bg-gray-100 rounded-lg border border-gray-300">
                    <p className="text-xs text-gray-700 flex items-center gap-1.5">
                        <HelpCircle className="w-3.5 h-3.5 flex-shrink-0" />
                        Écrivez le code et utilisez <code className="bg-gray-200 px-1 rounded font-mono text-[10px]">{'{{blank}}'}</code> pour les trous à compléter. L'élève remplira les blancs.
                    </p>
                </div>
                <div>
                    <Label className="text-xs text-gray-500">Langage</Label>
                    <Select value={language} onValueChange={(v) => updateCodeField(0, v)}>
                        <SelectTrigger className="h-8 text-sm">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {['javascript', 'typescript', 'python', 'java', 'c', 'cpp', 'html', 'css', 'sql', 'php', 'ruby', 'go', 'rust', 'bash'].map(lang => (
                                <SelectItem key={lang} value={lang}>{lang}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <div>
                    <Label className="text-xs text-gray-500">
                        Code template
                        <span className="text-gray-400 font-normal ml-1">
                            ({blankCount} trou{blankCount > 1 ? 's' : ''} détecté{blankCount > 1 ? 's' : ''})
                        </span>
                    </Label>
                    <Textarea
                        value={template}
                        onChange={(e) => updateCodeField(1, e.target.value)}
                        placeholder={`function greet(name) {\n  return {{blank}} + name;\n}`}
                        className="min-h-[120px] font-mono text-sm bg-[#1e1e1e] text-[#d4d4d4] border-gray-600"
                        spellCheck={false}
                    />
                </div>
                <div>
                    <Label className="text-xs text-gray-500 font-medium">
                        {blankCount > 1 ? `Réponses attendues (${blankCount} valeurs, séparées par des virgules)` : 'Réponse attendue'}
                    </Label>
                    {blankCount > 1 ? (
                        <div className="space-y-2">
                            {Array.from({ length: blankCount }).map((_, blankIdx) => {
                                const correctArr = Array.isArray(question.correctAnswer) ? question.correctAnswer : [question.correctAnswer || ''];
                                return (
                                    <div key={blankIdx} className="flex items-center gap-2">
                                        <span className="text-xs text-gray-400 w-16 flex-shrink-0">Trou {blankIdx + 1} :</span>
                                        <Input
                                            value={correctArr[blankIdx] || ''}
                                            onChange={(e) => {
                                                const newArr = [...correctArr];
                                                while (newArr.length <= blankIdx) newArr.push('');
                                                newArr[blankIdx] = e.target.value;
                                                updateQuestion(index, 'correctAnswer', newArr);
                                            }}
                                            placeholder={`Valeur du trou ${blankIdx + 1}`}
                                            className="h-8 text-sm font-mono border-emerald-300 bg-emerald-50/50"
                                        />
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <Input
                            value={typeof question.correctAnswer === 'string' ? question.correctAnswer : ''}
                            onChange={(e) => updateQuestion(index, 'correctAnswer', e.target.value)}
                            placeholder="La réponse attendue"
                            className="h-8 text-sm font-mono border-emerald-300 bg-emerald-50/50"
                        />
                    )}
                </div>
            </div>
        );
    };

    // ===== MAIN QUESTION FORM RENDERER =====

    const renderQuestionForm = (question: Question, index: number) => {
        const isExpanded = expandedQuestions.has(index);
        const typeInfo = getTypeInfo(question.questionType);
        const issue = questionIssue(question);
        const picKey = `pic-${index}`;
        const expKey = `exp-${index}`;
        const showPic = !!question.questionPic || openExtras.has(picKey);
        const showExp = !!question.explanation || openExtras.has(expKey);

        return (
            <div
                key={index}
                className={`overflow-hidden rounded-2xl border bg-white transition-[border-color,box-shadow] duration-150 ${
                    isExpanded ? 'border-[#1a1512] shadow-[0_0_0_1px_#1a1512]' : 'border-[#e6e0d6] hover:border-[#d6cec2]'
                }`}
            >
                {/* En-tête : numéro, format, énoncé résumé, état */}
                <button
                    type="button"
                    onClick={() => toggleQuestion(index)}
                    aria-expanded={isExpanded}
                    className="flex w-full items-center gap-3 p-3 text-left sm:p-4"
                >
                    <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-[family-name:var(--font-funnel-display)] text-sm tabular-nums ${
                            isExpanded ? 'bg-[#1a1512] text-[#fdfaf4]' : 'bg-[#f5efe3] text-[#6b625c]'
                        }`}
                    >
                        {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-[#1a1512]">
                            {question.question.trim() || <span className="font-normal text-[#97938e]">Nouvelle question</span>}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1.5 text-xs text-[#97938e]">
                            {typeInfo.icon}
                            {typeInfo.label}
                            <span aria-hidden>·</span>
                            {question.point} pt{question.point > 1 ? 's' : ''}
                        </span>
                    </span>
                    {issue ? (
                        <span className="hidden shrink-0 rounded-full bg-[#fff4e0] px-2.5 py-1 text-xs font-semibold text-[#9a5d00] sm:inline">
                            {issue}
                        </span>
                    ) : (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#3f8a1f]" aria-label="Question complète" />
                    )}
                    {isExpanded ? <ChevronUp className="h-4 w-4 shrink-0 text-[#97938e]" /> : <ChevronDown className="h-4 w-4 shrink-0 text-[#97938e]" />}
                </button>

                {isExpanded && (
                    <div className="space-y-5 border-t border-[#f0e9dc] p-4">
                        {/* 1. Énoncé */}
                        <div>
                            <Label className="mb-1.5 block text-sm font-semibold text-[#1a1512]">Question posée à l&apos;élève</Label>
                            <Textarea
                                autoFocus={!question.question}
                                value={question.question}
                                onChange={(e) => updateQuestion(index, 'question', e.target.value)}
                                placeholder="Ex : Quelle est la dérivée de x² ?"
                                className="min-h-[72px] rounded-xl text-sm"
                            />
                            {question.question.includes('$') && (
                                <div className="mt-1.5 rounded-xl bg-[#fdfaf4] p-2 text-sm">
                                    {renderLatexPreview(question.question)}
                                </div>
                            )}
                        </div>

                        {/* 2. Réponses (selon le format) */}
                        <div>
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                <p className="text-sm font-semibold text-[#1a1512]">Réponse</p>
                                <label className="flex items-center gap-2 text-xs text-[#6b625c]">
                                    Format
                                    <Select value={question.questionType} onValueChange={(v) => changeQuestionType(index, v as QuestionType)}>
                                        <SelectTrigger className="h-8 w-auto gap-2 rounded-full border-[#e6e0d6] bg-[#fdfaf4] px-3 text-xs font-semibold text-[#1a1512]">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {QUESTION_TYPES.map((t) => (
                                                <SelectItem key={t.value} value={t.value}>
                                                    <span className="flex items-center gap-2">{t.icon}{t.label}</span>
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </label>
                            </div>
                            {question.questionType === 'QCM' && renderQCMFields(question, index)}
                            {question.questionType === 'Vrai/Faux' && renderVraiFauxFields(question, index)}
                            {question.questionType === 'Réponse courte' && renderReponseCourteFields(question, index)}
                            {question.questionType === 'Classement' && renderClassementFields(question, index)}
                            {question.questionType === 'Glisser-déposer' && renderGlisserDeposerFields(question, index)}
                            {question.questionType === 'Slider' && renderSliderFields(question, index)}
                            {question.questionType === 'Code' && renderCodeFields(question, index)}
                            {question.questionType === 'Texte à trous' && renderTexteATrousFields(question, index)}
                            {question.questionType === 'Point sur image' && renderPinFields(question, index)}
                            {question.questionType === 'Zone sur image' && renderZoneFields(question, index)}
                            {question.questionType === 'Graphique' && renderGraphFields(question, index)}
                        </div>

                        {/* 3. Facultatif : image et explication, repliées tant qu'on n'en veut pas */}
                        {showPic && (
                            <div>
                                <Label className="mb-1.5 flex items-center gap-1 text-xs font-medium text-[#6b625c]">
                                    {/* `Image` est l'icône lucide, pas un <img> */}
                                    {/* eslint-disable-next-line jsx-a11y/alt-text */}
                                    <Image className="h-3 w-3" />
                                    Image (adresse web)
                                </Label>
                                <Input
                                    value={question.questionPic || ''}
                                    onChange={(e) => updateQuestion(index, 'questionPic', e.target.value)}
                                    placeholder="https://exemple.com/image.png"
                                    className="h-9 rounded-xl text-sm"
                                />
                                {question.questionPic && (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={question.questionPic} alt="Aperçu" className="mt-2 max-h-32 rounded-xl border border-[#e6e0d6]" onError={(e) => (e.currentTarget.style.display = 'none')} />
                                )}
                            </div>
                        )}
                        {showExp && (
                            <div>
                                <Label className="mb-1.5 flex items-center gap-1 text-xs font-medium text-[#6b625c]">
                                    <Lightbulb className="h-3 w-3" />
                                    Explication montrée après la réponse
                                </Label>
                                <Textarea
                                    value={question.explanation || ''}
                                    onChange={(e) => updateQuestion(index, 'explanation', e.target.value)}
                                    placeholder="Pourquoi c'est la bonne réponse ? Une phrase suffit."
                                    className="min-h-[60px] rounded-xl text-sm"
                                />
                            </div>
                        )}

                        {/* Pied : extras, points, dupliquer, supprimer */}
                        <div className="flex flex-wrap items-center gap-2 border-t border-[#f0e9dc] pt-3">
                            {!showPic && (
                                <button type="button" onClick={() => toggleExtra(picKey)} className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#d6cec2] px-3 py-1.5 text-xs font-medium text-[#6b625c] transition-[border-color,color,transform] duration-150 hover:border-[#1a1512] hover:text-[#1a1512] active:scale-[0.97]">
                                    <Plus className="h-3 w-3" /> Image
                                </button>
                            )}
                            {!showExp && (
                                <button type="button" onClick={() => toggleExtra(expKey)} className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#d6cec2] px-3 py-1.5 text-xs font-medium text-[#6b625c] transition-[border-color,color,transform] duration-150 hover:border-[#1a1512] hover:text-[#1a1512] active:scale-[0.97]">
                                    <Plus className="h-3 w-3" /> Explication
                                </button>
                            )}
                            <label className="ml-auto flex items-center gap-1.5 text-xs text-[#6b625c]">
                                Points
                                <Input
                                    type="number"
                                    min="0.25"
                                    step="0.25"
                                    value={question.point}
                                    onChange={(e) => updateQuestion(index, 'point', parseFloat(e.target.value) || 0)}
                                    className="h-8 w-16 rounded-full text-center text-xs"
                                />
                            </label>
                            <button type="button" onClick={() => duplicateQuestion(index)} title="Dupliquer" aria-label="Dupliquer la question" className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#97938e] transition-[background-color,color,transform] duration-150 hover:bg-[#f5efe3] hover:text-[#1a1512] active:scale-[0.94]">
                                <Copy className="h-4 w-4" />
                            </button>
                            <button type="button" onClick={() => removeQuestion(index)} title="Supprimer" aria-label="Supprimer la question" className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#97938e] transition-[background-color,color,transform] duration-150 hover:bg-[#fdecec] hover:text-[#c2272d] active:scale-[0.94]">
                                <Trash2 className="h-4 w-4" />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        );
    };

    // Bouton de format dans le choix d'une nouvelle question
    const renderTypeChoice = (type: (typeof QUESTION_TYPES)[number], big: boolean) => (
        <button
            key={type.value}
            type="button"
            onClick={() => addQuestion(type.value)}
            className={`flex items-start gap-3 rounded-2xl border border-[#e6e0d6] bg-white text-left transition-[border-color,background-color,transform] duration-150 ease-out hover:border-[#ff6a1a] hover:bg-[#fff4ec] active:scale-[0.98] ${big ? 'p-3.5' : 'p-2.5'}`}
        >
            <span className={`flex shrink-0 items-center justify-center rounded-xl bg-[#f5efe3] text-[#1a1512] ${big ? 'h-9 w-9' : 'h-7 w-7'}`}>
                {type.icon}
            </span>
            <span className="min-w-0">
                <span className="block text-sm font-semibold text-[#1a1512]">{type.label}</span>
                <span className="block text-xs leading-snug text-[#97938e]">{type.description}</span>
            </span>
        </button>
    );

    // Zone d'ajout : un bouton, puis le choix du format
    const renderAddQuestion = () =>
        typePickerOpen ? (
            <div className="rounded-2xl border border-[#e6e0d6] bg-[#fdfaf4] p-3">
                <div className="mb-2.5 flex items-center justify-between">
                    <p className="text-sm font-semibold text-[#1a1512]">Quel format pour cette question ?</p>
                    <button type="button" onClick={() => { setTypePickerOpen(false); setShowAllTypes(false); }} aria-label="Fermer" className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#97938e] hover:bg-white hover:text-[#1a1512]">
                        <X className="h-4 w-4" />
                    </button>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {QUESTION_TYPES.filter(t => COMMON_TYPES.includes(t.value)).map(t => renderTypeChoice(t, true))}
                </div>
                {showAllTypes ? (
                    <>
                        <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wider text-[#97938e]">Autres formats</p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {QUESTION_TYPES.filter(t => !COMMON_TYPES.includes(t.value)).map(t => renderTypeChoice(t, false))}
                        </div>
                    </>
                ) : (
                    <button type="button" onClick={() => setShowAllTypes(true)} className="mt-2.5 text-sm font-medium text-[#c24a0a] hover:underline">
                        Voir les {QUESTION_TYPES.length - COMMON_TYPES.length} autres formats (classement, image, graphique, code…)
                    </button>
                )}
            </div>
        ) : (
            <button
                type="button"
                onClick={() => { setTypePickerOpen(true); setExpandedQuestions(new Set()); }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#e6e0d6] py-4 text-sm font-semibold text-[#6b625c] transition-[border-color,color,background-color,transform] duration-150 ease-out hover:border-[#ff6a1a] hover:bg-[#fff4ec] hover:text-[#c24a0a] active:scale-[0.99]"
            >
                <Plus className="h-4 w-4" />
                {questions.length === 0 ? 'Ajouter la première question' : 'Ajouter une question'}
            </button>
        );

    // ===== MAIN RENDER =====

    const stepTitle = (n: number, label: string, hint?: string) => (
        <div className="mb-3 flex items-baseline gap-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center self-center rounded-lg bg-[#1a1512] font-[family-name:var(--font-funnel-display)] text-sm text-[#fdfaf4]">{n}</span>
            <h3 className="font-[family-name:var(--font-funnel-display)] text-lg text-[#1a1512]">{label}</h3>
            {hint && <span className="text-xs text-[#97938e]">{hint}</span>}
        </div>
    );

    return (
        <form onSubmit={handleSubmit} className="space-y-7 pt-2">
            {/* Présence d'édition (autres personnes sur ce quiz) */}
            {initialData?._id && (
                <EditingPresenceBanner room={`edit:quiz:${initialData._id}`} label="ce quiz" />
            )}

            {/* 1. L'essentiel */}
            <section>
                {stepTitle(1, "Le quiz")}
                <div className="space-y-3">
                    <div>
                        <Label htmlFor="quiz-title" className="mb-1.5 block text-sm font-semibold text-[#1a1512]">Titre</Label>
                        <Input
                            id="quiz-title"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="Ex : Les fonctions dérivées"
                            className="h-10 rounded-xl"
                            required
                        />
                    </div>

                    {needsCourseSelection ? (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {/* Filtre de la liste des cours (elle est longue) */}
                            <div className="relative sm:col-span-2">
                                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#97938e]" />
                                <Input
                                    type="search"
                                    placeholder="Filtrer les cours par titre…"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="h-9 rounded-full pl-9 text-sm"
                                />
                            </div>
                            <div>
                                <Label className="mb-1.5 block text-sm font-semibold text-[#1a1512]">Cours</Label>
                                <Select
                                    value={selectedCourseId}
                                    onValueChange={(value) => { setSelectedCourseId(value); setSelectedSectionId(''); }}
                                    disabled={loadingCourses}
                                >
                                    <SelectTrigger className="h-10 rounded-xl">
                                        <SelectValue placeholder={loadingCourses ? "Chargement…" : "Choisir un cours"} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {loadingCourses ? (
                                            <div className="flex items-center justify-center py-4"><Loader2 className="h-5 w-5 animate-spin" /></div>
                                        ) : filteredCourses.length > 0 ? (
                                            filteredCourses.map((course) => (
                                                <SelectItem key={course._id} value={course._id}>{course.title}</SelectItem>
                                            ))
                                        ) : (
                                            <div className="px-2 py-4 text-center text-sm text-gray-500">Aucun cours trouvé</div>
                                        )}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <Label className="mb-1.5 block text-sm font-semibold text-[#1a1512]">Section</Label>
                                <Select value={selectedSectionId} onValueChange={setSelectedSectionId} disabled={!selectedCourse}>
                                    <SelectTrigger className="h-10 rounded-xl">
                                        <SelectValue placeholder={selectedCourse ? "Choisir une section" : "Choisis d'abord un cours"} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {selectedCourse && selectedCourse.sections.length > 0 ? (
                                            selectedCourse.sections.map((section) => (
                                                <SelectItem key={section._id} value={section._id}>{section.title}</SelectItem>
                                            ))
                                        ) : (
                                            <div className="px-2 py-4 text-center text-sm text-gray-500">Aucune section dans ce cours</div>
                                        )}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    ) : null}
                </div>
            </section>

            {/* 2. Questions */}
            <section>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    {stepTitle(2, "Les questions", questions.length > 0 ? `${questions.length} · ${totalPoints} pt${totalPoints > 1 ? 's' : ''}` : undefined)}
                    <button type="button" onClick={() => setShowLatexHelp(!showLatexHelp)} className="-mt-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[#6b625c] hover:bg-[#f5efe3] hover:text-[#1a1512]">
                        <Calculator className="h-3.5 w-3.5" />
                        Écrire des maths
                    </button>
                </div>
                {showLatexHelp && (
                    <div className="mb-3 space-y-1 rounded-xl border border-[#e6e0d6] bg-[#fdfaf4] p-3 text-xs text-[#6b625c]">
                        <p>• <code className="rounded bg-white px-1">$x^2 + y^2$</code> → formule dans la phrase</p>
                        <p>• <code className="rounded bg-white px-1">$$\frac{'{a}'}{'{b}'}$$</code> → formule centrée</p>
                        <p>• Marche dans les questions et les réponses de QCM.</p>
                    </div>
                )}
                <div className="space-y-2">
                    {questions.map((question, index) => renderQuestionForm(question, index))}
                    {renderAddQuestion()}
                </div>
            </section>

            {/* 3. Options avancées, repliées par défaut */}
            <details open={usesAdvanced} className="group rounded-2xl border border-[#e6e0d6] bg-white">
                <summary className="flex cursor-pointer list-none items-center gap-2.5 p-4 [&::-webkit-details-marker]:hidden">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#f5efe3] font-[family-name:var(--font-funnel-display)] text-sm text-[#6b625c]">3</span>
                    <span className="font-[family-name:var(--font-funnel-display)] text-lg text-[#1a1512]">Options</span>
                    <span className="text-xs text-[#97938e]">facultatif · description, compétences, temps</span>
                    <ChevronDown className="ml-auto h-4 w-4 text-[#97938e] transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <div className="space-y-6 border-t border-[#f0e9dc] p-4">
                    <div>
                        <Label className="mb-1.5 block text-sm font-semibold text-[#1a1512]">Description</Label>
                        <Textarea
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Ce que ce quiz fait réviser, en une phrase."
                            className="min-h-[60px] rounded-xl"
                        />
                    </div>

                    <div>
                        <p className="mb-1 flex items-center gap-2 text-sm font-semibold text-[#1a1512]">
                            <Target className="h-4 w-4 text-[#ff6a1a]" />
                            Compétences du programme
                        </p>
                        <p className="mb-2 text-xs text-[#6b625c]">
                            Les élèves qui réussissent le quiz valident ces compétences.
                        </p>
                        <SkillPicker
                            selectedSkills={competencies}
                            onChange={setCompetencies}
                            placeholder="Rechercher une compétence (ex : équation, fraction…)"
                        />
                    </div>

                    <div>
                        <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#1a1512]">
                            <Clock className="h-4 w-4 text-[#97938e]" />
                            Bonus / malus de temps
                        </p>
                        <div className="space-y-3">
                            {/* Bonus */}
                            <div className={`rounded-xl border p-3 transition-colors ${timeBonusEnabled ? 'border-emerald-200 bg-emerald-50/40' : 'border-[#e6e0d6]'}`}>
                                <label className="flex cursor-pointer items-center justify-between gap-3">
                                    <span className="flex items-center gap-2">
                                        <ArrowUp className={`h-4 w-4 ${timeBonusEnabled ? 'text-emerald-600' : 'text-[#97938e]'}`} />
                                        <span>
                                            <span className="block text-sm font-medium text-[#1a1512]">Bonus de rapidité</span>
                                            <span className="block text-xs text-[#97938e]">Récompense les élèves rapides</span>
                                        </span>
                                    </span>
                                    <input type="checkbox" role="switch" checked={timeBonusEnabled} onChange={(e) => setTimeBonusEnabled(e.target.checked)} className="h-4 w-4 accent-emerald-600" />
                                </label>
                                {timeBonusEnabled && (
                                    <div className="mt-3 grid grid-cols-2 gap-3 border-t border-emerald-200 pt-3">
                                        <div>
                                            <Label className="text-xs text-gray-500">Temps cible (minutes)</Label>
                                            <Input type="number" min="1" step="1" value={timeBonusTarget} onChange={(e) => setTimeBonusTarget(parseInt(e.target.value) || 1)} className="h-8 text-sm" />
                                            <p className="mt-1 text-[10px] text-gray-400">Fini avant ce temps → bonus</p>
                                        </div>
                                        <div>
                                            <Label className="text-xs text-gray-500">Bonus (%)</Label>
                                            <Input type="number" min="1" max="100" step="1" value={timeBonusPercent} onChange={(e) => setTimeBonusPercent(parseInt(e.target.value) || 1)} className="h-8 text-sm" />
                                            <p className="mt-1 text-[10px] text-gray-400">15 = +15 % sur le score</p>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Malus */}
                            <div className={`rounded-xl border p-3 transition-colors ${timePenaltyEnabled ? 'border-red-200 bg-red-50/40' : 'border-[#e6e0d6]'}`}>
                                <label className="flex cursor-pointer items-center justify-between gap-3">
                                    <span className="flex items-center gap-2">
                                        <ArrowDown className={`h-4 w-4 ${timePenaltyEnabled ? 'text-red-600' : 'text-[#97938e]'}`} />
                                        <span>
                                            <span className="block text-sm font-medium text-[#1a1512]">Malus de lenteur</span>
                                            <span className="block text-xs text-[#97938e]">Pénalise les dépassements de temps</span>
                                        </span>
                                    </span>
                                    <input type="checkbox" role="switch" checked={timePenaltyEnabled} onChange={(e) => setTimePenaltyEnabled(e.target.checked)} className="h-4 w-4 accent-red-600" />
                                </label>
                                {timePenaltyEnabled && (
                                    <div className="mt-3 grid grid-cols-3 gap-3 border-t border-red-200 pt-3">
                                        <div>
                                            <Label className="text-xs text-gray-500">Temps max (min)</Label>
                                            <Input type="number" min="1" step="1" value={timePenaltyMax} onChange={(e) => setTimePenaltyMax(parseInt(e.target.value) || 1)} className="h-8 text-sm" />
                                            <p className="mt-1 text-[10px] text-gray-400">Malus après ce temps</p>
                                        </div>
                                        <div>
                                            <Label className="text-xs text-gray-500">Malus (%/min)</Label>
                                            <Input type="number" min="1" max="50" step="1" value={timePenaltyPerMin} onChange={(e) => setTimePenaltyPerMin(parseInt(e.target.value) || 1)} className="h-8 text-sm" />
                                            <p className="mt-1 text-[10px] text-gray-400">Retiré par minute</p>
                                        </div>
                                        <div>
                                            <Label className="text-xs text-gray-500">Malus max (%)</Label>
                                            <Input type="number" min="5" max="100" step="5" value={timePenaltyMaxPercent} onChange={(e) => setTimePenaltyMaxPercent(parseInt(e.target.value) || 5)} className="h-8 text-sm" />
                                            <p className="mt-1 text-[10px] text-gray-400">Plafond</p>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {(timeBonusEnabled || timePenaltyEnabled) && (
                                <div className="space-y-1 rounded-xl bg-[#fdfaf4] p-3 text-xs text-[#6b625c]">
                                    <p className="font-medium text-[#1a1512]">Exemple sur un score de 8/10 :</p>
                                    {timeBonusEnabled && (
                                        <p className="text-emerald-700">
                                            Fini en {Math.max(1, timeBonusTarget - 1)} min → <strong>{Math.round(8 * (1 + timeBonusPercent / 100))}</strong> pts (+{timeBonusPercent} %)
                                        </p>
                                    )}
                                    <p>Fini dans les temps → <strong>8</strong> pts</p>
                                    {timePenaltyEnabled && (
                                        <p className="text-red-700">
                                            Fini en {timePenaltyMax + 2} min → <strong>{Math.round(8 * (1 - Math.min(2 * timePenaltyPerMin, timePenaltyMaxPercent) / 100))}</strong> pts (−{Math.min(2 * timePenaltyPerMin, timePenaltyMaxPercent)} %)
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </details>

            {/* Barre d'enregistrement : dit ce qui manque au lieu de griser sans raison */}
            <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-[#e6e0d6] bg-white/90 px-4 py-3 backdrop-blur-sm sm:-mx-6 sm:px-6">
                <p className="min-w-0 flex-1 text-sm">
                    {missing.length > 0 ? (
                        <span className="text-[#9a5d00]">Il manque {missing.join(', ')}.</span>
                    ) : incomplete > 0 ? (
                        <span className="text-[#9a5d00]">
                            {incomplete} question{incomplete > 1 ? 's' : ''} à compléter — tu peux quand même enregistrer.
                        </span>
                    ) : (
                        <span className="text-[#2c7a1c]">
                            Prêt : {questions.length} question{questions.length > 1 ? 's' : ''}, {totalPoints} pt{totalPoints > 1 ? 's' : ''}.
                        </span>
                    )}
                </p>
                <button type="button" onClick={onCancel} className="dash-button dash-button-secondary active:scale-[0.97]">
                    Annuler
                </button>
                <button
                    type="submit"
                    disabled={isSubmitting || missing.length > 0}
                    className="dash-button dash-button-primary active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
                >
                    <Save className="h-4 w-4" />
                    {isSubmitting ? 'Enregistrement…' : initialData?._id ? 'Enregistrer' : 'Créer le quiz'}
                </button>
            </div>
        </form>
    );
}
