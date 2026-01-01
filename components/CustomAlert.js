window.CustomAlert = function({ title, msg, onConfirm, onCancel, isDanger, confirmText, type = 'alert' }) {
    const { useState, useEffect, useRef } = React;
    const [inputValue, setInputValue] = useState('');
    const inputRef = useRef(null);
    
    useEffect(() => {
        if (type === 'prompt' && inputRef.current) {
            inputRef.current.focus();
        }
    }, [type]);

    const handleConfirm = () => {
        if (type === 'prompt' && !inputValue.trim()) return;
        onConfirm(type === 'prompt' ? inputValue : undefined);
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter') handleConfirm();
        if (e.key === 'Escape') onCancel();
    };

    return (
        <div className="custom-alert-overlay" onClick={onCancel}>
            <div className="custom-alert-box" onClick={e => e.stopPropagation()}>
                <h3 className="alert-title">{title}</h3>
                <p className="alert-msg">{msg}</p>
                {type === 'prompt' && (
                    <input 
                        ref={inputRef}
                        className="modal-input" 
                        style={{marginBottom: '20px', width: '100%', boxSizing: 'border-box'}}
                        value={inputValue} 
                        onChange={(e) => setInputValue(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Type here..."
                    />
                )}
                <div className="alert-actions">
                    {(type === 'confirm' || type === 'prompt') && (
                        <button className="alert-btn cancel" onClick={onCancel}>Cancel</button>
                    )}
                    <button 
                        className={`alert-btn ${isDanger ? 'danger' : 'confirm'}`} 
                        onClick={handleConfirm}
                    >
                        {confirmText || (isDanger ? 'Delete / Ban' : 'Confirm')}
                    </button>
                </div>
            </div>
        </div>
    );
}

