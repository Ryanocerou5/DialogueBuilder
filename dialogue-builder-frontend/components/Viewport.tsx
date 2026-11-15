import React, { useState, useRef, useEffect } from "react";
import Passage from "../components/Passage";
import type { PassageItem } from "../types/PassageItem";

interface ViewportProps {
    passages: Record<string, PassageItem>;
    setPassages: React.Dispatch<
        React.SetStateAction<Record<string, PassageItem>>
    >;
    selectedId: string | null;
    setSelectedId: React.Dispatch<React.SetStateAction<string | null>>;
    selectedIdArray: string[];
    setSelectedIdArray: React.Dispatch<React.SetStateAction<string[]>>;
    onEditPassage: () => void;
}

function Viewport({
    passages,
    setPassages,
    selectedId,
    setSelectedId,
    selectedIdArray,
    setSelectedIdArray,
    onEditPassage,
}: ViewportProps) {
    // #region STATES
    const [pos, setPos] = useState({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    const [draggingPassageId, setDraggingPassageId] = useState<string | null>(
        null,
    );
    const dragging = useRef(false);
    const start = useRef({ x: 0, y: 0 });
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [mouseDown, setMouseDown] = useState(false);
    const [selecting, setSelecting] = useState(false);
    const selectingRef = useRef(false);
    // #endregion

    // #region LISTENERS
    useEffect(() => {
        drawConnections();
    }, [passages, pos, zoom]);

    useEffect(() => {
        function handleKeyDown(e: KeyboardEvent) {
            if (e.key === "Shift" && !mouseDown) {
                setSelecting(true);
                selectingRef.current = true;
            }
        }

        function handleKeyUp(e: KeyboardEvent) {
            if (e.key === "Shift" && !mouseDown) {
                setSelecting(false);
                selectingRef.current = false;
            }
        }

        window.addEventListener("keydown", handleKeyDown);
        window.addEventListener("keyup", handleKeyUp);

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
            window.removeEventListener("keyup", handleKeyUp);
        };
    }, [mouseDown]);
    // #endregion

    // #region MOUSE HANDLERS
    function onMouseDown(e: React.MouseEvent) {
        setMouseDown(true);
        start.current = { x: e.clientX, y: e.clientY };

        if (selectingRef.current) {
            beginBoxSelect(e);
        } else {
            beginDrag(e);
        }
    }

    function onMouseMove(e: React.MouseEvent) {
        if (!dragging.current) return;

        if (selectingRef.current) {
            updateBoxSelect(e);
        } else {
            updateDrag(e);
        }
    }

    function onMouseUp() {
        setMouseDown(false);

        if (selectingRef.current) {
            endBoxSelect();
        } else {
            endDrag();
        }

        dragging.current = false;
        setDraggingPassageId(null);
    }

    function onWheel(e: React.WheelEvent) {
        e.preventDefault();
        handleZoom(e);
    }

    // #endregion

    // #region VIEWPORT CONTROLS
    function beginDrag(e: React.MouseEvent) {
        const rect = e.currentTarget.getBoundingClientRect();
        const mouseX = (e.clientX - rect.left - pos.x) / zoom;
        const mouseY = (e.clientY - rect.top - pos.y) / zoom;

        const hitPassage = Object.values(passages).find(
            (p) =>
                mouseX >= p.x &&
                mouseX <= p.x + 40 &&
                mouseY >= p.y &&
                mouseY <= p.y + 20,
        );

        if (hitPassage) {
            setDraggingPassageId(hitPassage.id);

            if (selectedIdArray.length > 0) {
                // Multi-select is active, do NOT clear it
                // Make sure the clicked passage is included
                if (!selectedIdArray.includes(hitPassage.id)) {
                    setSelectedIdArray((prev) => [...prev, hitPassage.id]);
                }
            } else {
                // Single selection, only set selectedId
                setSelectedId(hitPassage.id);
            }
        } else {
            setDraggingPassageId(null);

            // Clicking empty space clears all selection
            setSelectedId(null);
            setSelectedIdArray([]);
        }

        dragging.current = true;
    }

    function updateDrag(e: React.MouseEvent) {
        const dx = e.clientX - start.current.x;
        const dy = e.clientY - start.current.y;

        if (draggingPassageId) {
            // If multiple selected, move all
            const selected =
                selectedIdArray.length > 0
                    ? selectedIdArray
                    : [draggingPassageId];

            setPassages((prev) => {
                const copy = { ...prev };
                selected.forEach((id) => {
                    copy[id] = {
                        ...copy[id],
                        x: copy[id].x + dx / zoom,
                        y: copy[id].y + dy / zoom,
                    };
                });
                return copy;
            });
        } else {
            setCameraPos(pos.x + dx, pos.y + dy);
        }

        start.current = { x: e.clientX, y: e.clientY };
    }

    function endDrag() {
        if (draggingPassageId) {
            setPassages((prev) => ({
                ...prev,
                [draggingPassageId]: {
                    ...prev[draggingPassageId],
                    x: snapToGrid(prev[draggingPassageId].x, 20),
                    y: snapToGrid(prev[draggingPassageId].y, 20),
                },
            }));
        }
    }

    function handleZoom(e: React.WheelEvent) {
        const zoomSpeed = 0.001;
        const delta = -e.deltaY * zoomSpeed;

        let newZoom = zoom + delta;
        newZoom = Math.min(Math.max(newZoom, 0.7), 3);

        const rect = e.currentTarget.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        const worldX = (mouseX - pos.x) / zoom;
        const worldY = (mouseY - pos.y) / zoom;

        const newPosX = mouseX - worldX * newZoom;
        const newPosY = mouseY - worldY * newZoom;

        setCameraPos(newPosX, newPosY);
        setZoom(newZoom);
    }
    // #endregion

    // #region BOX SELECT
    const [box, setBox] = useState<{
        x: number;
        y: number;
        width: number;
        height: number;
    } | null>(null);

    function beginBoxSelect(e: React.MouseEvent) {
        dragging.current = true;
        const rect = e.currentTarget.getBoundingClientRect();
        const startX = e.clientX - rect.left;
        const startY = e.clientY - rect.top;
        setBox({ x: startX, y: startY, width: 0, height: 0 });
    }

    function updateBoxSelect(e: React.MouseEvent) {
        if (!box) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        setBox(
            (prev) =>
                prev && {
                    ...prev,
                    width: mouseX - prev.x,
                    height: mouseY - prev.y,
                },
        );
    }

    function endBoxSelect() {
        if (!box) return;

        const selected = Object.values(passages)
            .filter((p) => {
                const x0 = Math.min(box.x, box.x + box.width);
                const x1 = Math.max(box.x, box.x + box.width);
                const y0 = Math.min(box.y, box.y + box.height);
                const y1 = Math.max(box.y, box.y + box.height);

                return p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1;
            })
            .map((p) => p.id);

        if (selected.length === 0) {
            // No passages in box → deselect
            setSelectedId(null);
        } else if (selected.length === 1) {
            // Single passage → keep old single selection logic
            setSelectedId(selected[0]);
        } else {
            // Multiple → temporarily store array
            setSelectedIdArray(selected); // New state in Viewport
        }

        setBox(null);
        selectingRef.current = false;
        setSelecting(false);
    }
    // #endregion

    // #region UTILITY
    function clamp(value: number, min: number, max: number) {
        return Math.min(Math.max(value, min), max);
    }

    function snapToGrid(value: number, gridSize: number) {
        return Math.round(value / gridSize) * gridSize;
    }

    function setCameraPos(x: number, y: number) {
        // world size
        const worldWidth = 3000;
        const worldHeight = 3000;

        // viewport size
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        const clampedX = clamp(x, viewportWidth - worldWidth * zoom, 0);
        const clampedY = clamp(y, viewportHeight - worldHeight * zoom, 0);

        setPos({ x: clampedX, y: clampedY });
    }

    function drawConnections() {
        if (!canvasRef.current) return;
        const ctx = canvasRef.current.getContext("2d");
        if (!ctx) return;

        ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);

        ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
        ctx.lineWidth = 2;

        Object.values(passages).forEach((p) => {
            // Collect destination IDs: either single destination or multiple choices
            const destinations: string[] =
                p.choices.length > 0
                    ? p.choices.map((c) => c.destinationId).filter(Boolean) // remove empty IDs
                    : p.destinationId
                      ? [p.destinationId]
                      : [];

            destinations.forEach((destId) => {
                const dest = passages[destId];
                if (!dest) return;

                const startX = p.x * zoom + pos.x + 20 * zoom;
                const startY = p.y * zoom + pos.y + 10 * zoom;
                const endX = dest.x * zoom + pos.x + 20 * zoom;
                const endY = dest.y * zoom + pos.y + 10 * zoom;

                ctx.beginPath();
                ctx.moveTo(startX, startY);
                ctx.lineTo(endX, endY);
                ctx.stroke();
            });
        });
    }
    // #endregion

    // #region REACT COMPONENT
    return (
        <div
            className="viewportContainer"
            onMouseDown={onMouseDown}
            onMouseMove={onMouseMove}
            onMouseUp={onMouseUp}
            onWheel={onWheel}
        >
            {selecting && box && (
                <div
                    style={{
                        position: "absolute",
                        left: box.x,
                        top: box.y,
                        width: box.width,
                        height: box.height,
                        border: "1px dashed #fff",
                        backgroundColor: `#FFFFFF22`,
                        pointerEvents: "none",
                    }}
                />
            )}
            <canvas
                ref={canvasRef}
                className="connectionsCanvas"
                width={3000}
                height={3000}
            />
            <div
                className="worldContainer"
                style={{
                    transform: `translate(${pos.x}px, ${pos.y}px) scale(${zoom})`,
                }}
            >
                {Object.values(passages).map((item) => (
                    <Passage
                        key={item.id}
                        passage={item}
                        pos={{ x: item.x, y: item.y }}
                        isSelected={
                            selectedIdArray.includes(item.id) ||
                            item.id === selectedId
                        }
                        onSelect={() => {
                            if (selectedIdArray.length > 0) {
                                // Multi-select is active, keep it
                                // Optionally, move this clicked passage to the front for dragging priority
                                if (!selectedIdArray.includes(item.id)) {
                                    setSelectedIdArray((prev) => [
                                        ...prev,
                                        item.id,
                                    ]);
                                }
                            } else {
                                // No multi-select, normal single selection
                                setSelectedId(item.id);
                            }
                        }}
                        onDoubleClick={onEditPassage}
                    />
                ))}
            </div>
        </div>
    );
    // #endregion
}

export default Viewport;
