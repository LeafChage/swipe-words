import { useState, type FC } from "react";
import { FlashCardBody } from "./flash-card-body";
import { FlashCardActions } from "./flash-card-actions";
import type { Rating } from "../core/rating";
import { useTtsAutoPlay } from "@/hooks/useTtsAutoPlay";

type CardData = {
    id: string;
    front: string;
    answer: string;
};

export type FlashCardProps = CardData & {
    onRate?: (rating: Rating) => void;
    // how many times "again" has sent this card to the back of the deck in this
    // session. Deck bookkeeping rather than card data, so the card component
    // itself doesn't take it: the stack folds it into the React key instead, so
    // a card coming back around remounts fresh (unflipped, no fly-off styling).
    attempt: number;
};

const getSwipeStyle = (direction: "right" | "left" | null) => {
    if (direction === "left") {
        return {
            transform: "translateX(-520px) rotate(-24deg)",
            opacity: 0,
            transition: "transform 220ms ease-out, opacity 220ms ease-out",
        };
    }

    if (direction === "right") {
        return {
            transform: "translateX(520px) rotate(24deg)",
            opacity: 0,
            transition: "transform 220ms ease-out, opacity 220ms ease-out",
        };
    }

    return {
        transform: "translateX(0) rotate(0)",
        opacity: 1,
        transition: "transform 220ms ease-out, opacity 220ms ease-out",
    };
};

// again/hard fly off to the left, good/easy fly off to the right
const directionForRating = (rating: Rating): "left" | "right" =>
    rating === "again" || rating === "hard" ? "left" : "right";

// `isTop` is what makes this card the one actually being looked at; the cards
// stacked behind it are mounted but never visible.
export const FlashCard: FC<
    Omit<FlashCardProps, "attempt"> & { isTop: boolean }
> = ({
    front,
    answer,
    onRate,
    isTop,
}) => {
    const [flyDirection, setFlyDirection] =
        useState<"left" | "right" | null>(null);
    const [isFlipped, setIsFlipped] = useState(false);

    // reads itself aloud when it comes into view, and again on each flip
    const playBlockedAutoPlay =
        useTtsAutoPlay(isTop ? (isFlipped ? answer : front) : null);

    const rateCard = (rating: Rating) => {
        setFlyDirection(directionForRating(rating));

        window.setTimeout(() => {
            onRate?.(rating);
            setFlyDirection(null);
        }, 220);
    };

    return (
        <div
            className="flex h-full w-full flex-col overflow-hidden rounded-[28px] bg-white shadow-2xl"
            style={getSwipeStyle(flyDirection)}
        >
            <FlashCardBody front={front} answer={answer} isFlipped={isFlipped} />
            {/* only ever shown before the first tap of the session: the
                browser won't speak unprompted, so ask for the gesture instead
                of failing silently. `shadow-none` for the same reason as in
                `tts-text.tsx`: Obsidian's unlayered `button` rule would
                otherwise put its own `--input-shadow` under this one. */}
            {playBlockedAutoPlay && (
                <button
                    type="button"
                    onClick={playBlockedAutoPlay}
                    className="mx-4 mb-2 rounded-2xl bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-600 shadow-none ring-1 ring-sky-100 transition hover:bg-sky-100"
                >
                    🔊 Tap to enable sound
                </button>
            )}
            <FlashCardActions
                onShow={() => setIsFlipped((flipped) => !flipped)}
                onRate={rateCard}
            />
        </div>
    );
};
