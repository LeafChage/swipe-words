import { useEffect, useState, useCallback } from "react";
import type { FlashCardProps } from "../flash-card/flash-card";
import type { IObsidianRepository } from "../obsidian/app";
import type { UIAPI } from "../obsidian/api";
import type { Rating } from "../core/rating";

export const useFlashCards = (
    repository: IObsidianRepository | undefined,
    ui: UIAPI | undefined
) => {
    const [cards, setCards] = useState<FlashCardProps[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Load cards on mount or when repository changes
    useEffect(() => {
        if (!repository) {
            setIsLoading(false);
            return;
        }

        const loadCards = async () => {
            try {
                setIsLoading(true);
                setError(null);

                const initialFiles = repository.findInitialCards();
                const loadedCards = await Promise.all(
                    initialFiles.map(async (file) => ({
                        id: file.path,
                        front: await repository.showQuizzFront(file),
                        answer: await repository.showQuizzBack(file),
                        attempt: 0,
                        onRate: async (rating: Rating) => {
                            try {
                                await repository.rate(file, rating);
                            } catch (e) {
                                ui?.notice(`Error rating card: ${e}`);
                            }
                        },
                    }))
                );

                setCards(loadedCards);
            } catch (e) {
                const errorMsg = e instanceof Error ? e.message : String(e);
                setError(errorMsg);
                console.error("Failed to load cards:", e);
            } finally {
                setIsLoading(false);
            }
        };

        loadCards();
    }, [repository, ui]);

    // Handle card action (rating)
    const handleCardAction = useCallback(
        (card: FlashCardProps, rating: Rating) => {
            card.onRate?.(rating);
            setCards((prevCards) => {
                const [rated, ...rest] = prevCards;
                if (!rated) {
                    return prevCards;
                }

                // "again" means it wasn't remembered, so the scheduling written
                // by `rate` isn't the whole story: put it at the very back of
                // the deck we're holding so it comes round again this session.
                // Anything else drops off the stack for good.
                return rating === "again"
                    ? [...rest, { ...rated, attempt: rated.attempt + 1 }]
                    : rest;
            });
        },
        []
    );

    return {
        cards,
        isLoading,
        error,
        handleCardAction,
    };
};
