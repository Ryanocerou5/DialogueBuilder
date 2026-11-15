import './App.css'
import Header from '../components/Header'
import Viewport from '../components/Viewport'
import PassageEditor from '../components/PassageEditor';
import { useState } from 'react';
import { Passages as initialPassages } from "../db/PassagesLibrary"
import type { PassageItem } from '../types/PassageItem';

function App() {
    const [passages, setPassages] = useState<Record<string, PassageItem>>(
        Object.fromEntries(initialPassages.map(p => [p.id, p]))
    );

    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [openedPassage, setOpenedPassage] = useState<PassageItem | null>(null);
    const [selectedIdArray, setSelectedIdArray] = useState<string[]>([]);

    function handleAddPassage() {
        setOpenedPassage(
            { id: "", destinationId:"", text: "", choices: [], x: 0, y: 0 }
        )
    }
    function handleEditPassage() {
        if (!selectedId)
        {
            console.log("No passage selected!")
            return;
        }
        setOpenedPassage(passages[selectedId]);
    }
    function handleSavePassage(draft: PassageItem) {
        if (!draft.id) {
            alert("Please enter an ID");
            return;
        }

        setPassages(prev => {
            const copy = { ...prev };
            const oldId = openedPassage?.id;

            // Handle renaming
            if (oldId && oldId !== draft.id) {
                delete copy[oldId];
            }

            // Save the current passage
            copy[draft.id] = draft;

            // If passage has no choices and the destinationId is non-empty
            if (draft.choices.length === 0 && draft.destinationId) {
                // Auto-create a blank passage if it doesn't exist yet
                if (!copy[draft.destinationId]) {
                    copy[draft.destinationId] = {
                        id: draft.destinationId,
                        destinationId: "",
                        text: "",
                        choices: [],
                        x: draft.x + 60,
                        y: draft.y
                    };
                }
            }

            if (draft.choices.length > 0) {
            draft.choices.forEach((choice, index) => {
                if (!choice.destinationId) return; // skip empty destination
                if (!copy[choice.destinationId]) {
                    copy[choice.destinationId] = {
                        id: choice.destinationId,
                        destinationId: "",
                        text: "",
                        choices: [],
                        x: draft.x,
                        y: draft.y + (index + 1) * 40
                    };
                }
            });
        }


            return copy;
        });

        setOpenedPassage(null);
        setSelectedId(null);
    }


    function handleDeletePassage() {

    }

    return (
        <>
            <Header 
                onAdd={handleAddPassage}
                onEdit={handleEditPassage}
            />
            <Viewport 
                passages={passages}
                setPassages={setPassages}
                selectedId={selectedId}
                setSelectedId={setSelectedId}
                selectedIdArray={selectedIdArray}
                setSelectedIdArray={setSelectedIdArray}
                onEditPassage={handleEditPassage}
            />
            {openedPassage && (
                <PassageEditor 
                    passage={openedPassage}
                    onClose={() => {
                        setOpenedPassage(null);
                        setSelectedId(null);
                    }}
                    onSave={handleSavePassage}
                    onDelete={handleDeletePassage}
                />
            )}
        </>
    )
}

export default App;
