import { useState } from "react";
import type { PassageItem } from "../types/PassageItem"

export const SelectState = {
  IDLE: "idle",
  HOVER: "hover",
  SELECT: "select",
} as const;

export type SelectState = (typeof SelectState)[keyof typeof SelectState];

interface PassageProps {
    passage: PassageItem;
    pos: { x:number, y:number };
    isSelected: boolean;
    onSelect: () => void;
    onDoubleClick: () => void;
}

function getVisualState(isSelected: boolean, isHovered: boolean): SelectState {
    if (isSelected) return SelectState.SELECT;
    if (isHovered) return SelectState.HOVER;
    return SelectState.IDLE;
}

function getPassageClass(state: SelectState) { 
    switch (state) { 
        case SelectState.IDLE: return "passageIdle"; 
        case SelectState.HOVER: return "passageHovered"; 
        case SelectState.SELECT: return "passageSelected"; 
        default: return ""; 
    }
}

function Passage( { passage, pos, isSelected, onSelect, onDoubleClick }: PassageProps ) {
    const [isHovered, setIsHovered] = useState<boolean>(false);

    const visualState = getVisualState(isSelected, isHovered);

    return (
        <div 
            className={`passageContainer ${getPassageClass(visualState)}`}
            style={{ left: pos.x, top: pos.y }}
            onMouseDown={onSelect}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            onDoubleClick={onDoubleClick}
            >
                <p>
                    {passage.id}
                </p>
        </div>
    )
}

export default Passage;