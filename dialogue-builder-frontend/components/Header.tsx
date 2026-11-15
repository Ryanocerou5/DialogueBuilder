interface HeaderProps {
    onAdd: () => void,
    onEdit: () => void;
}

function Header({ onAdd, onEdit }: HeaderProps) {
    return (
        <div className="headerContainer">
            <div className="titleContainer">
                <h1 className="title">
                    Dialogue Builder
                </h1>
            </div>
            <div className="spacerContainer" />
            <div className="toolbarContainer">
                <div 
                    className="addPassageContainer"
                    onClick={onAdd}>
                    <p>
                        + Passage
                    </p>
                </div>
                <div className="editPassageContainer"
                    onClick={onEdit}>
                    <p>
                        ✎ Edit
                    </p>
                </div>
                <div className="fileOptionsContainer">
                    <p>
                        ☰ File
                    </p>
                </div>
            </div>
        </div>
    )
}

export default Header;