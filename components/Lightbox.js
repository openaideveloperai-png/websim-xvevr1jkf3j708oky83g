window.Lightbox = function({ src, meme, onClose, showAlert, isMinas, highlightedCommentId, highlightColor }) {
    const { useState, useEffect, useRef } = React;
    const imgRef = useRef(null);
    const isVideo = meme.type && meme.type.startsWith('video/');
    const [showSidebar, setShowSidebar] = useState(false);
    const [showQR, setShowQR] = useState(false);
    const [qrData, setQrData] = useState('');
    const isMobile = useIsMobile();
    const [showMobileReactions, setShowMobileReactions] = useState(false);

    // Editing State
    const [isEditing, setIsEditing] = useState(false);
    const [editName, setEditName] = useState(meme.name || meme.filename);
    const [editDesc, setEditDesc] = useState(meme.description || '');

    useEffect(() => {
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = ''; };
    }, []);

    // Sync state if meme updates
    useEffect(() => {
        setEditName(meme.name || meme.filename);
        setEditDesc(meme.description || '');
    }, [meme]);

    useEffect(() => {
        if (meme && meme.id) window.trackView(meme.id);
    }, [meme.id]);

    const handleSaveInfo = async () => {
        // CHECKPOINT
        if (!(await window.verifyAdmin())) {
            window.enforceSecurityCheckpoint();
            return;
        }
        
        try {
            await room.collection('meme').update(meme.id, {
                name: window.applyHomoglyphs(editName),
                description: window.applyHomoglyphs(editDesc)
            });
            setIsEditing(false);
            window.playSound('success');
        } catch(e) {
            console.error(e);
            showAlert('Error', 'Failed to update meme info.', () => {});
        }
    };

    const toggleFullscreen = () => {
        if (!document.fullscreenElement) imgRef.current?.requestFullscreen().catch(err => console.log(err));
        else document.exitFullscreen();
    };

    const handleQR = async (e) => {
        e.stopPropagation();
        if (showQR) { setShowQR(false); return; }
        try {
            // Use direct URL for everything to avoid opening the app website
            const targetUrl = meme.url;
            
            const dataUrl = await QRCode.toDataURL(targetUrl, { margin: 1, width: 200, color: { dark: '#000000', light: '#ffffff' } });
            setQrData(dataUrl);
            setShowQR(true);
            playSound('click');
        } catch (err) { console.error("QR Error", err); }
    };

    const handleDownload = async (e) => {
        e.stopPropagation();
        playSound('click');
        try {
            const response = await fetch(meme.url);
            const blob = await response.blob();
            const blobUrl = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = meme.filename || (isVideo ? 'video.mp4' : 'meme.png');
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(blobUrl);
            playSound('success');
        } catch (err) { window.open(meme.url, '_blank'); }
    };

    const handleMobileClose = (e) => { playSound('click'); onClose(e); };
    
    return (
        <div className="lightbox" onClick={(e) => { if(isMobile) setShowMobileReactions(false); onClose(e); }}>
            {isMobile && (<div className="mobile-top-bar" onClick={e => e.stopPropagation()}><button className="mobile-back-btn" onClick={handleMobileClose}><i className="ri-arrow-left-line"></i></button></div>)}
            {!isMobile && <button className="lightbox-close" onClick={(e) => { playSound('click'); onClose(e); }}><i className="ri-close-line"></i></button>}
            
            <div className="lightbox-layout" onClick={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}>
                <div className="lightbox-media-area" onClick={() => { if(isMobile) setShowSidebar(false); setShowQR(false); }}>
                    {isVideo ? <CustomVideoPlayer src={src} /> : (
                        <div className="img-wrapper">
                            <img ref={imgRef} src={src} />
                            {!isMobile && <div className="fullscreen-trigger" onClick={toggleFullscreen} title="Fullscreen"><i className="ri-fullscreen-line"></i></div>}
                        </div>
                    )}
                    {showQR && (
                        <div className="qr-overlay" onClick={e => e.stopPropagation()}>
                            <div className="qr-card"><h3>Scan to View</h3><img src={qrData} alt="QR Code" /><button onClick={() => setShowQR(false)}>Close</button></div>
                        </div>
                    )}
                    <div className="media-info-bar">
                        {!isMobile ? (
                            <>
                                <div className="uploader-badge"><img src={`https://images.websim.com/avatar/${meme.username}`} alt="" onError={(e) => e.target.src = 'https://images.websim.com/avatar/default'}/><span><strong>{meme.username}</strong></span></div>
                                
                                {isEditing ? (
                                    <div className="lightbox-edit-form">
                                        <input className="lb-edit-input" value={editName} onChange={e => setEditName(e.target.value)} placeholder="Title" />
                                        <textarea className="lb-edit-input" value={editDesc} onChange={e => setEditDesc(e.target.value)} placeholder="Description" rows="2" />
                                        <div className="lb-edit-actions">
                                            <button onClick={handleSaveInfo} className="lb-save-btn">Save</button>
                                            <button onClick={() => setIsEditing(false)} className="lb-cancel-btn">Cancel</button>
                                        </div>
                                    </div>
                                ) : (
                                    <>
                                        <div style={{display:'flex', alignItems:'flex-start', justifyContent:'space-between'}}>
                                            <h2 className="media-title">{meme.name || meme.filename}</h2>
                                            {isMinas && <button className="mini-btn" onClick={() => setIsEditing(true)} style={{marginTop:'12px', opacity:0.5}}><i className="ri-pencil-fill"></i></button>}
                                        </div>
                                        {meme.description && <p className="media-desc">{meme.description}</p>}
                                    </>
                                )}

                                <div style={{display:'flex', gap:'10px', alignItems:'center', marginTop: '10px'}}><ReactionBar meme={meme} /><button className="mini-action-btn" onClick={handleDownload} title="Download"><i className="ri-download-line"></i></button><button className="mini-action-btn" onClick={handleQR} title="QR Code"><i className="ri-qr-code-line"></i></button></div>
                            </>
                        ) : (
                            <div className="mobile-info-container">
                                <div className="mobile-user-row"><img src={`https://images.websim.com/avatar/${meme.username}`} className="mobile-mini-avatar" onError={(e) => e.target.src = 'https://images.websim.com/avatar/default'}/><span className="mobile-mini-username">{meme.username}</span></div>
                                <h2 className="media-title">{meme.name || meme.filename}</h2>
                                <div className="mobile-action-bar" onClick={e => e.stopPropagation()}>
                                    {showMobileReactions && <div className="mobile-reaction-tray"><ReactionBar meme={meme} /></div>}
                                    <button className={`mobile-act-btn ${showMobileReactions ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); setShowMobileReactions(!showMobileReactions); }}><i className="ri-emotion-line"></i><span>React</span></button>
                                    <button className="mobile-act-btn" onClick={() => setShowSidebar(true)}><i className="ri-chat-3-line"></i><span>Chat</span></button>
                                    <button className="mobile-act-btn" onClick={handleQR}><i className="ri-qr-code-line"></i><span>QR</span></button>
                                    <button className="mobile-act-btn" onClick={handleDownload}><i className="ri-download-line"></i><span>Save</span></button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
                <div 
                    className={`lightbox-sidebar ${showSidebar ? 'open' : ''}`} 
                    onClick={e => e.stopPropagation()}
                    onPointerDown={e => e.stopPropagation()}
                    onMouseDown={e => e.stopPropagation()}
                    onMouseUp={e => e.stopPropagation()}
                    onTouchStart={e => e.stopPropagation()}
                    onTouchEnd={e => e.stopPropagation()}
                >
                    {isMobile && <div className="sidebar-handle" onClick={() => setShowSidebar(!showSidebar)}></div>}
                    <div className="sidebar-content" style={{height: '100%', display: 'flex', flexDirection: 'column'}}><CommentSection meme={meme} showAlert={showAlert} isMinas={isMinas} highlightedCommentId={highlightedCommentId} highlightColor={highlightColor} /></div>
                </div>
            </div>
        </div>
    );
}

