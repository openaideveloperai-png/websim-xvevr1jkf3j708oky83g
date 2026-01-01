// Global cache for video thumbnails to prevent re-generation
if (!window.videoThumbCache) window.videoThumbCache = new Map();
if (!window.activeThumbnailGenerators) window.activeThumbnailGenerators = 0;

const VideoSmartPlayer = ({ src, className }) => {
    const { useState, useRef, useEffect } = React;
    const containerRef = useRef(null);
    const [thumbUrl, setThumbUrl] = useState(window.videoThumbCache.get(src) || null);
    const [isHovering, setIsHovering] = useState(false);
    const isVisible = window.useOnScreen(containerRef, '200px');
    const [shouldLoadVideo, setShouldLoadVideo] = useState(false);

    // Generate Thumbnail Effect
    useEffect(() => {
        if (thumbUrl) return; // Already have it
        if (!isVisible) return; // Don't generate if off screen
        
        // Simple queue mechanism to prevent freezing
        if (window.activeThumbnailGenerators > 2) {
            const t = setTimeout(() => {
                // Trigger re-render to try again
                setThumbUrl(prev => prev); 
            }, 1000);
            return () => clearTimeout(t);
        }

        let isMounted = true;
        const generate = async () => {
            window.activeThumbnailGenerators++;
            try {
                const video = document.createElement('video');
                video.src = src;
                video.crossOrigin = 'anonymous';
                video.currentTime = 0.5; // Seek a bit into the video
                video.preload = 'metadata';
                video.muted = true;
                video.playsInline = true;

                await new Promise((resolve, reject) => {
                    video.onloadeddata = () => {
                        video.currentTime = 0.5;
                    };
                    video.onseeked = () => resolve();
                    video.onerror = reject;
                    // Timeout
                    setTimeout(() => resolve(), 3000);
                });

                if (!isMounted) return;

                const canvas = document.createElement('canvas');
                canvas.width = video.videoWidth || 300;
                canvas.height = video.videoHeight || 300;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                
                try {
                    const dataUrl = canvas.toDataURL('image/jpeg', 0.7); // Low quality jpg for thumb
                    window.videoThumbCache.set(src, dataUrl);
                    if (isMounted) setThumbUrl(dataUrl);
                } catch(e) {
                    // Canvas tainted (CORS) - Fallback
                    console.warn("Canvas tainted", e);
                }
                
                // Cleanup
                video.src = "";
                video.load();
            } catch (e) {
                console.error("Thumb gen failed", e);
            } finally {
                window.activeThumbnailGenerators--;
            }
        };
        
        generate();
        return () => { isMounted = false; };
    }, [src, thumbUrl, isVisible]);

    const handleMouseEnter = () => {
        if(!window.matchMedia('(hover: none)').matches) {
            setIsHovering(true);
            setShouldLoadVideo(true);
        }
    };

    const handleMouseLeave = () => {
        setIsHovering(false);
    };

    return (
        <div 
            ref={containerRef} 
            className="video-thumb-container" 
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            style={{ width: '100%', height: '100%', position: 'relative', background: '#000', minHeight: '200px' }}
        >
            <div className="type-indicator"><i className="ri-movie-fill"></i><span>VIDEO</span></div>
            
            {/* Show Image Thumbnail if available and not hovering */}
            {thumbUrl && !isHovering ? (
                <img 
                    src={thumbUrl} 
                    className={className}
                    style={{
                        objectFit: 'contain', 
                        width: '100%', 
                        height: '100%',
                        display: 'block' 
                    }}
                />
            ) : (
                /* Fallback or Play on Hover */
                (shouldLoadVideo || !thumbUrl) ? (
                    <video 
                        src={src} 
                        className={className}
                        muted 
                        loop 
                        autoPlay={isHovering}
                        playsInline 
                        preload="metadata" // Strictly metadata until hover
                        style={{
                            objectFit: 'contain', 
                            width: '100%', 
                            height: '100%',
                            display: 'block'
                        }}
                    />
                ) : <div className="spinner" style={{position:'absolute', top:'50%', left:'50%', transform:'translate(-50%,-50%)'}}></div>
            )}
        </div>
    );
};

window.MemeCard = React.memo(function({ meme, canManage, onSelect, showAlert, viewMode, stats }) {
    const { useState } = React;
    const [copySuccess, setCopySuccess] = useState(false);
    const isVideo = meme.type && meme.type.startsWith('video/');
    const views = stats?.views || 0;
    
    // In phone mode, reduce overhead
    if (viewMode === 'phone') {
        return (
             <div className="meme-card" onClick={() => { playSound('click'); onSelect(meme); }}>
                {isVideo ? (
                    <video 
                        src={`${meme.url}#t=0.1`} 
                        className="meme-image" 
                        style={{width:'100%', height:'100%', objectFit:'cover'}} 
                        muted 
                        playsInline 
                        preload="metadata" 
                    />
                ) : (
                    <img src={meme.url} alt="" className="meme-image" style={{width:'100%', height:'100%', objectFit:'cover'}} />
                )}
             </div>
        );
    }
    const dateStr = new Date(meme.uploadedAt || meme.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    const displayName = meme.name || meme.filename;

    const handleDelete = async (e) => {
        e.stopPropagation(); 
        // CHECKPOINT
        if (!(await window.verifyAdmin())) {
             window.enforceSecurityCheckpoint();
             return;
        }
        
        showAlert('Delete Meme?', 'This action cannot be undone. It will be gone forever.', async () => {
            // Double Checkpoint inside callback
            if (await window.verifyAdmin()) {
                await room.collection('meme').delete(meme.id);
                playSound('success');
            }
        }, true, 'Delete');
    };

    const handleCopy = async (e) => {
        e.stopPropagation();
        if (isVideo) {
            try { await navigator.clipboard.writeText(meme.url); setCopySuccess(true); setTimeout(() => setCopySuccess(false), 2000); } catch (e) {}
            return;
        }
        try {
            const response = await fetch(meme.url);
            const blob = await response.blob();
            await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
            setCopySuccess(true); setTimeout(() => setCopySuccess(false), 2000);
        } catch (err) {
            try { await navigator.clipboard.writeText(meme.url); setCopySuccess(true); setTimeout(() => setCopySuccess(false), 2000); } catch (e) {}
        }
    };

    const handleDownload = async (e) => {
        e.stopPropagation();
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
        } catch (err) { window.open(meme.url, '_blank'); }
    };

    return (
        <div className="meme-card" onClick={() => { playSound('click'); onSelect(meme); }}>
            {isVideo ? (
                <VideoSmartPlayer src={meme.url} className="meme-image" />
            ) : <img src={meme.url} alt={meme.filename} className="meme-image" />}
            
            <div className="card-view-badge">
                <i className="ri-eye-fill"></i> {views}
            </div>
            
            <div className="meme-overlay">
                <div className="meme-info">
                    <div className="uploader-mini"><img src={`https://images.websim.com/avatar/${meme.username}`} alt="" /><span>{meme.username}</span></div>
                    <h3 className="meme-title">{displayName}</h3>
                    <div style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
                        <span className="meme-date">Uploaded {dateStr}</span>
                    </div>
                </div>
                <div className="meme-actions">
                    {canManage && <button className="action-btn delete-btn" onClick={handleDelete} title="Delete"><i className="ri-delete-bin-line"></i></button>}
                    <button className="action-btn" onClick={handleCopy} title="Copy Image" style={copySuccess ? { background: '#ebff00', color: 'black' } : {}}><i className={copySuccess ? "ri-check-line" : "ri-clipboard-line"}></i></button>
                    <button className="action-btn" onClick={handleDownload} title="Download"><i className="ri-download-line"></i></button>
                </div>
            </div>
        </div>
    );
});

