"use client";

import React from "react";
import Link from "next/link";
import { HelpCircle, User } from "lucide-react";
import BookmarkButton from "@/components/BookmarkButton";
import UsernameDisplay from "@/components/ui/UsernameDisplay";
import ManualExercise from "@/components/exercises/ManualExercise";

interface ExerciseProps {
    exercise: {
        _id: string;
        title: string;
        content: string;
        difficulty: string;
        correction?: { text?: string; image?: string };
        hints?: string[];
        image?: string;
        author?: {
            _id: string;
            username: string;
            image?: string;
        };
        createdAt?: string;
    };
    index: number;
    onAskQuestion?: () => void;
}

export default function ExerciseCard({ exercise, index, onAskQuestion }: ExerciseProps) {
    const author = exercise.author;

    return (
        <ManualExercise
            id={`exercice-${index + 1}`}
            exercise={exercise}
            number={index + 1}
            actions={
                <>
                    <BookmarkButton exerciseId={exercise._id} size="sm" />
                    {onAskQuestion && (
                        <button
                            type="button"
                            onClick={onAskQuestion}
                            className="wk-ex__icon-btn"
                            title="Poser une question sur cet exercice"
                            aria-label="Poser une question sur cet exercice"
                        >
                            <HelpCircle className="h-[18px] w-[18px]" />
                        </button>
                    )}
                </>
            }
            footer={
                author && (
                    <>
                        {author.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={author.image} alt="" className="h-5 w-5 rounded-full object-cover" />
                        ) : (
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#f5efe3]">
                                <User className="h-3 w-3" />
                            </span>
                        )}
                        <span>Proposé par</span>
                        <Link href={`/compte/${author._id}`} className="hover:underline">
                            <UsernameDisplay username={author.username} userId={author._id} className="font-medium text-[#1a1512]" />
                        </Link>
                    </>
                )
            }
        />
    );
}
