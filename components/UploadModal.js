window.UploadModal = function({ onClose }) {
    const { useState, useRef, useEffect } = React;
    const [isDragging, setIsDragging] = useState(false);
    const [step, setStep] = useState('idle'); // idle, uploading, saving, success, error
    const [errorMsg, setErrorMsg] = useState('');
    const [selectedFile, setSelectedFile] = useState(null);
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [uploadedUrl, setUploadedUrl] = useState(null);
    const fileInputRef = useRef(null);

    const handleFileSelect = (file) => {
        if (!file) return;
        if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
            alert('Images or Videos only, please.');
            return;
        }
        setSelectedFile(file);
        setStep('idle');
        setErrorMsg('');
        setUploadedUrl(null);
        
        const defaultName = file.name.replace(/\.[^/.]+$/, "");
        setName(defaultName);
    };

    const handleUpload = async () => {
        if (!selectedFile) return;
        
        // CHECKPOINT: Verify Admin Status immediately before action
        const isAdmin = await window.verifyAdmin();
        if (!isAdmin) {
            // Trigger ban logic if not admin
            const user = await window.websim.getCurrentUser();
            
            setStep('error');
            setErrorMsg("Security Checkpoint Failed: Unauthorized Access.");
            
            // Log security incident
             try {
                await room.collection('user_warning').create({
                    target_username: user ? user.username : 'unknown',
                    reason: 'CRITICAL: Bypassed UI controls to attempt upload',
                    acknowledged: false,
                    created_at: new Date().toISOString()
                });
            } catch(e) {}
            
            window.enforceSecurityCheckpoint(); // Likely triggers ban screen
            return;
        }

        setErrorMsg('');
        let currentUrl = uploadedUrl;

        try {
            // Redundant local check (though verifyAdmin covers it)
            const user = await window.websim.getCurrentUser();
            if (!user || user.username !== 'minas_cool') {
                // If a non-owner attempts to upload, blacklist them from future meme uploads and warn them.
                try {
                    // Create a banned_user entry to prevent future uploads (best-effort; may fail if permissions restricted).
                    await room.collection('banned_user').create({
                        banned_username: user ? user.username : 'unknown',
                        reason: 'Unauthorized attempt to upload memes',
                        created_at: new Date().toISOString()
                    }).catch(() => {});
                } catch (e) { console.warn("Could not create ban record", e); }

                try {
                    // Auto-create a warning record for admin review
                    await room.collection('user_warning').create({
                        target_username: user ? user.username : 'unknown',
                        reason: 'Attempted unauthorized meme upload',
                        acknowledged: false,
                        created_at: new Date().toISOString()
                    }).catch(() => {});
                } catch (e) { console.warn("Could not create warning record", e); }

                // Provide immediate feedback to the uploader and stop processing.
                setStep('error');
                setErrorMsg("Upload blocked: only the owner (minas_cool) can stash memes. This attempt has been recorded.");
                showAlert('Upload Blocked', 'Only the owner can upload memes. Your attempt has been logged and a warning has been issued.', () => {}, true, 'OK', 'alert');
                window.playSound('click');
                return;
            }

            // Proceed with normal upload for owner
            if (!currentUrl) {
                setStep('uploading');
                // Upload to blob storage
                currentUrl = await window.websim.upload(selectedFile);
                setUploadedUrl(currentUrl);
            }

            setStep('saving');
            
            const payload = {
                url: currentUrl,
                filename: selectedFile.name,
                name: window.applyHomoglyphs(name.trim() || selectedFile.name),
                type: selectedFile.type,
                description: window.applyHomoglyphs(description.trim()),
                uploadedAt: new Date().toISOString()
            };

            await room.collection('meme').create(payload);
            
            setStep('success');
            window.playSound('success');
            setTimeout(onClose, 1500);

        } catch (e) {
            console.error("Upload workflow error:", e);
            
            // Smart Error Handling: Check if the meme actually made it despite the error (False Negative check)
            try {
                const user = await window.websim.getCurrentUser();
                if (user) {
                    const recent = await room.collection('meme').getList();
                    // Check for exact name match within last 1 minute
                    const match = recent.find(m => 
                        m.username === user.username && 
                        m.name === (name.trim() || selectedFile.name) && 
                        new Date(m.created_at) > new Date(Date.now() - 60000)
                    );
                    
                    if (match) {
                        console.log("Recovered from false negative upload error");
                        setStep('success');
                        window.playSound('success');
                        setTimeout(onClose, 1500);
                        return;
                    }
                }
            } catch (recoveryError) {
                console.error("Recovery check failed", recoveryError);
            }

            setStep('error');
            if (currentUrl) {
                setErrorMsg("Connection timed out. If it appears in your feed, ignore this.");
            } else {
                setErrorMsg("Upload failed. Connection error or file too large.");
            }
        }
    };

    const onDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);
        if (step !== 'idle' && step !== 'error') return;
        handleFileSelect(e.dataTransfer.files[0]);
    };

    useEffect(() => { window.playSound('click'); }, []);

    const reset = () => {
        setSelectedFile(null);
        setName('');
        setDescription('');
        setUploadedUrl(null);
        setStep('idle');
        setErrorMsg('');
    };

    const isProcessing = step === 'uploading' || step === 'saving' || step === 'success';

    return (
        <div className="modal-overlay" onClick={() => { if(!isProcessing) onClose(); }}>
            <div className="modal-content" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h3 className="modal-title">Stash a Meme</h3>
                    {!isProcessing && <button className="close-btn" onClick={onClose}><i className="ri-close-line"></i></button>}
                </div>

                {/* SUCCESS STATE */}
                {step === 'success' && (
                    <div className="upload-state-container success">
                        <div className="success-checkmark"><i className="ri-check-line"></i></div>
                        <p>Stashed Successfully!</p>
                    </div>
                )}

                {/* LOADING STATES */}
                {(step === 'uploading' || step === 'saving') && (
                    <div className="upload-state-container">
                        <div className="spinner"></div>
                        <p>{step === 'uploading' ? 'Uploading media...' : 'Finishing up...'}</p>
                    </div>
                )}

                {/* INPUT / ERROR STATE */}
                {(step === 'idle' || step === 'error') && (
                    !selectedFile ? (
                        <div 
                            className={`drop-zone ${isDragging ? 'active' : ''}`}
                            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                            onDragLeave={() => setIsDragging(false)}
                            onDrop={onDrop}
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <i className="ri-upload-cloud-2-line" style={{fontSize: '2rem', color: '#666'}}></i>
                            <p>Drag & drop or click to select</p>
                            <input type="file" hidden ref={fileInputRef} accept="image/*,video/*" onChange={(e) => handleFileSelect(e.target.files[0])} />
                        </div>
                    ) : (
                        <div className="upload-form">
                            <div className="file-preview">
                                <i className={selectedFile.type.startsWith('video/') ? "ri-movie-line" : "ri-image-line"}></i>
                                <span className="filename-truncate">{selectedFile.name}</span>
                                <button className="remove-file-btn" onClick={reset}><i className="ri-close-circle-fill"></i></button>
                            </div>
                            
                            {step === 'error' && (
                                <div className="upload-error-msg">
                                    <i className="ri-error-warning-fill"></i> {errorMsg}
                                </div>
                            )}

                            <div className="input-group">
                                <label>Name</label>
                                <input type="text" className="modal-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Give it a name..." autoFocus />
                            </div>
                            <div className="input-group">
                                <label><span>Description / Roast</span></label>
                                <textarea className="modal-input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Add a description..." rows="2" style={{resize: 'none'}} />
                            </div>
                            
                            <button className="primary-btn" onClick={handleUpload}>
                                {step === 'error' ? 'Retry Save' : 'Upload Meme'}
                            </button>
                        </div>
                    )
                )}
            </div>
        </div>
    );
}