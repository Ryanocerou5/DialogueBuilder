import type { Choice } from "./Choice";

export interface PassageItem {
    id: string;
    destinationId: string;
    text: string;
    choices: Choice[];

    x: number;
    y: number;
}
