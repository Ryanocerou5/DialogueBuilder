import { useEffect, useState } from "react";
import type { PassageItem } from "../types/PassageItem"

interface PassageEditorProps {
    passage: PassageItem
    onClose: () => void;
    onSave: (updatedItem: PassageItem) => void;
    onDelete: (item: PassageItem) => void;
}

function PassageEditor( { passage, onClose, onSave, onDelete }: PassageEditorProps ) {
    const [draft, setDraft] = useState<PassageItem>({...passage});
    const hasChoices = draft.choices.length > 0;

    useEffect(() => {
        setDraft({...passage});
    }, [passage]);

    return (
        <div className="passageEditorContainer">
            <h2>Edit Passage</h2>
            <div className="passageEditorIDs">
                <label>
                    Passage ID:&nbsp;
                    <input
                        type="text"
                        value={draft.id}
                        onChange={e => setDraft({...draft, id: e.target.value})}
                    />
                </label>
                <label>
                    Destination ID:&nbsp;
                    <input
                        type="text"
                        value={draft.destinationId}
                        onChange={e => setDraft({...draft, destinationId: e.target.value})}
                        disabled={hasChoices}
                    />
                </label>
            </div>
            <div className="passageEditorContentsContainerParent">
                <input
                    className="passageEditorContentsContainer"
                    type="text"
                    value={draft.text}
                    onChange={e => setDraft({...draft, text: e.target.value})}
                />
            </div>
            

            {hasChoices && (
                <div className="passageEditorChoices">
                    {[0, 1, 2].map(i => {
                        const choice = draft.choices[i] ?? { text: "", destinationId: "" };

                        return(
                            <div className="passageEditorChoice">
                                <h3 className="passageChoiceHeader">Choice {i + 1}</h3>
                                <label key={i}>
                                    Text:&nbsp;
                                    <input
                                        type="text"
                                        value={choice.text}
                                        onChange={e => {
                                            const newChoices = [...draft.choices];
                                            newChoices[i] = { ...newChoices[i], text: e.target.value };
                                            setDraft({ ...draft, choices: newChoices });
                                        }}
                                    />
                                </label>
                                <label key={i}>
                                    Destination ID:&nbsp;
                                    <input
                                        type="text"
                                        value={choice.destinationId}
                                        onChange={e => {
                                            const newChoices = [...draft.choices];
                                            newChoices[i] = { ...newChoices[i], destinationId: e.target.value };
                                            setDraft({ ...draft, choices: newChoices });
                                        }}
                                    />
                                </label>
                            </div>
                        );
                    })}
                </div>
            )}
            <div className="passageEditorActions">
                <label>
                Choice:
                    <input
                        type="checkbox"
                        checked={hasChoices}
                        onChange={e => {
                            if (e.target.checked && draft.choices.length === 0) {
                                // initialize with 3 empty choices
                                setDraft({ ...draft, choices: [{ text: "", destinationId: "" }, { text: "", destinationId: "" }, { text: "", destinationId: "" }] });
                            } else if (!e.target.checked) {
                                // clear choices
                                setDraft({ ...draft, choices: [] });
                            }
                        }}
                    />
                </label>
                <button onClick={onClose}>
                    Cancel
                </button>
                <button
                    onClick={() => {
                    const payload: PassageItem = {
                        ...draft,
                        id: draft.id,
                        destinationId: draft.destinationId,
                        text: draft.text
                    };
                    onSave(payload);
                    }}
                >
                    Save
                </button>
                <button
                    style={{ backgroundColor: 'red', color: 'white' }}
                    onClick={() => onDelete(draft)}
                >
                    Delete
                </button>
            </div>
        </div>
    )
}

export default PassageEditor;