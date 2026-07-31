import type { FC } from "react";
import { FlashCardFace } from "./flash-card-face";
import { FlashCardAnswer } from "./flash-card-answer";
import { TtsMarkupText } from "./tts-text";

type FlashCardBodyProps = {
    front: string;
    answer: string;
    isFlipped: boolean;
};

export const FlashCardBody: FC<FlashCardBodyProps> = ({
    front,
    answer,
    isFlipped,
}) => {
    return (
        <div className="relative flex-1 p-8 [perspective:1000px]">
            <div
                className="relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d]"
                style={{ transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)" }}
            >
                <FlashCardFace label="Question" className="items-center overflow-auto text-center">
                    {/* `whitespace-pre-line`: a `front` written as a YAML block
                        scalar keeps its line breaks, and HTML would otherwise
                        collapse them into single spaces. `my-auto` centres the
                        question the way the face itself used to — but a front
                        long enough to overflow then scrolls from its first
                        line, instead of having the top cut off out of reach. */}
                    <h1 className="my-auto whitespace-pre-line text-3xl font-bold leading-tight text-slate-900">
                        <TtsMarkupText source={front} />
                    </h1>
                </FlashCardFace>
                <FlashCardFace
                    label="Answer"
                    className="items-start justify-start overflow-auto [transform:rotateY(180deg)]"
                >
                    <FlashCardAnswer md={answer} />
                </FlashCardFace>
            </div>
        </div>
    );
};
