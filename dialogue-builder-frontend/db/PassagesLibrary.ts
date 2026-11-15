import type { PassageItem } from "../types/PassageItem"

export const Passages: PassageItem[] = [
    { 
        id: "intro", 
        destinationId: "intro_2", 
        text: "Hey! My name is Bob!", 
        choices: [], 
        x: 100, y: 100 
    },
    { 
        id: "intro_2", 
        destinationId: "", 
        text: "What's your name?", 
        choices: [{ text: "Not Bob...", destinationId: "not_bob" }], 
        x: 400, y: 200 
    },
];