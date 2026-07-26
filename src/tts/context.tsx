import { createContext } from "react";
import type { TtsAPI } from "./tts-api";

export const TtsContext = createContext<TtsAPI | undefined>(undefined);
