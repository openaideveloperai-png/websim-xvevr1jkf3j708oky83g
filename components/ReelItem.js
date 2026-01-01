const ReelProgressBar = ({ videoRef }) => {
    const { useState, useEffect, useRef } = React;
    const [progress, setProgress] = useState(0);
    const [isScrubbing, setIsScrubbing] = useState(false);
    const barRef = useRef(null);
    const wasPlayingRef = useRef(false);

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        const update = () => {
            if (!isScrubbing && video.duration) {
                setProgress((video.currentTime / video.duration) * 100);
            }
        };

        video.addEventListener('timeupdate', update);
        return () => video.removeEventListener('timeupdate', update);
    }, [videoRef, isScrubbing]);

    useEffect(() => {
        if (!isScrubbing) return;

        const handleMove = (clientX) => {
            if (!barRef.current || !videoRef.current) return;
            const rect = barRef.current.getBoundingClientRect();
            const duration = videoRef.current.duration || 0;
            if (!duration) return;
            
            let p = (clientX - rect.left) / rect.width;
            p = Math.max(0, Math.min(1, p));
            setProgress(p * 100);
            videoRef.current.currentTime = p * duration;
        };

        const onMouseMove = (e) => handleMove(e.clientX);
        const onTouchMove = (e) => handleMove(e.touches[0].clientX);
        
        const onEnd = () => {
            setIsScrubbing(false);
            if (wasPlayingRef.current && videoRef.current) {
                videoRef.current.play().catch(() => {});
            }
        };

        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('touchmove', onTouchMove, { passive: false });
        document.addEventListener('mouseup', onEnd);
        document.addEventListener('touchend', onEnd);

        return () => {
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('touchmove', onTouchMove);
            document.removeEventListener('mouseup', onEnd);
            document.removeEventListener('touchend', onEnd);
        };
    }, [isScrubbing]);

    const startScrub = (clientX) => {
        setIsScrubbing(true);
        if (barRef.current && videoRef.current) {
             wasPlayingRef.current = !videoRef.current.paused;
             videoRef.current.pause();
             
             const rect = barRef.current.getBoundingClientRect();
             const duration = videoRef.current.duration || 0;
             let p = (clientX - rect.left) / rect.width;
             p = Math.max(0, Math.min(1, p));
             setProgress(p * 100);
             videoRef.current.currentTime = p * duration;
        }
    };

    return (
        <div 
            className={`reel-progress-container ${isScrubbing ? 'scrubbing' : ''}`}
            ref={barRef}
            onPointerDown={(e) => e.stopPropagation()} 
            onMouseDown={(e) => { e.stopPropagation(); startScrub(e.clientX); }}
            onTouchStart={(e) => { e.stopPropagation(); startScrub(e.touches[0].clientX); }}
            onClick={e => e.stopPropagation()}
        >
            <div className="reel-progress-fill" style={{ width: `${progress}%` }}>
                <div className="reel-progress-handle"></div>
            </div>
        </div>
    );
};

window.ReelLiveStats = function({ meme, onOpenComments }) {
    const comments = useComments(meme.id);
    const viewCount = useViewCount(meme.id);
    const commentCount = comments ? comments.length : 0;

    return (
        <>
            <ReelReactionButton meme={meme} />
            <button className="reel-btn" onClick={(e) => { e.stopPropagation(); onOpenComments(); }}>
                <i className="ri-chat-3-fill"></i>
                <span>{commentCount}</span>
            </button>
            <button className="reel-btn" onClick={(e) => {
                e.stopPropagation();
                try {
                    const link = document.createElement('a');
                    link.href = meme.url;
                    link.download = meme.filename || 'meme';
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    window.playSound('success');
                } catch(e) { window.open(meme.url, '_blank'); }
            }}><i className="ri-save-3-fill"></i></button>
            <div className="reel-stat-display">
                <i className="ri-eye-fill"></i>
                <span>{viewCount}</span>
            </div>
        </>
    );
};

window.ReelItem = function({ meme, isActive, showAlert, isMinas, setScrollLocked, show, shouldLoad, stats }) {
    const { useState, useEffect, useRef } = React;
    const [expandedDesc, setExpandedDesc] = useState(false);
    const [showComments, setShowComments] = useState(false);
    const [showSpeedIndicator, setShowSpeedIndicator] = useState(false);
    const [showMuteIndicator, setShowMuteIndicator] = useState(false);
    const [isMuted, setIsMuted] = useState(false);

    const videoRef = useRef(null);
    const isVideo = meme.type && meme.type.startsWith('video/');
    
    // Swipe to close logic
    const sheetRef = useRef(null);
    const touchStartY = useRef(0);
    const [dragOffset, setDragOffset] = useState(0);
    const [isDragging, setIsDragging] = useState(false);

    useEffect(() => {
        if (!videoRef.current) return;
        
        // Force disable remote playback API
        if (videoRef.current.disableRemotePlayback !== undefined) {
            videoRef.current.disableRemotePlayback = true;
        }

        if (isActive && show) { 
            window.trackView(meme.id); // Track view
            if (videoRef.current.paused) {
                videoRef.current.currentTime = 0; 
                videoRef.current.playbackRate = 1.0; 
                videoRef.current.play().catch(e => console.log('Autoplay blocked', e));
            }
        } else { 
            // If we have a ref, pause it
            videoRef.current.pause(); 
            if (!isActive) setShowComments(false);
        }
    }, [isActive, show, shouldLoad]);

    useEffect(() => {
        if (isActive && setScrollLocked) {
            setScrollLocked(showComments);
        }
        // Cleanup lock when unmounting or deactivated
        return () => {
            if (isActive && setScrollLocked) setScrollLocked(false);
        };
    }, [showComments, isActive, setScrollLocked]);

    // Advanced Pointer Logic for 2x Speed / Hold-Pause / Tap-Mute
    const actionRef = useRef(null);
    const startTimeRef = useRef(0);
    const startPosRef = useRef({ x: 0, y: 0 });

    const handlePointerDown = (e) => { 
        if (!isVideo || !videoRef.current || showComments) return;
        
        // Ignore clicks on UI controls (though they stop propagation usually)
        if (e.target.closest('.reel-ui-layer') || e.target.closest('.reel-progress-container')) return;

        startTimeRef.current = Date.now();
        startPosRef.current = { x: e.clientX, y: e.clientY };
        
        const width = window.innerWidth;
        const isLeftEdge = e.clientX < (width * 0.15); // 15% left edge for speed

        if (isLeftEdge) {
            actionRef.current = 'speed';
            videoRef.current.playbackRate = 2.0;
            setShowSpeedIndicator(true);
        } else {
            actionRef.current = 'pause';
            videoRef.current.pause();
        }
    };

    const handlePointerUp = (e) => { 
        if (!isVideo || !videoRef.current || !actionRef.current) return;
        
        const duration = Date.now() - startTimeRef.current;
        const moveX = Math.abs(e.clientX - startPosRef.current.x);
        const moveY = Math.abs(e.clientY - startPosRef.current.y);

        if (actionRef.current === 'speed') {
            videoRef.current.playbackRate = 1.0;
            setShowSpeedIndicator(false);
        } else if (actionRef.current === 'pause') {
            videoRef.current.play().catch(e => {}); // Resume
            
            // If it was a quick tap without much movement, toggle mute
            // Increased tolerance for mobile taps
            if (duration < 300 && moveX < 20 && moveY < 20) {
                videoRef.current.muted = !videoRef.current.muted;
                setIsMuted(videoRef.current.muted);
                
                // Re-trigger animation
                setShowMuteIndicator(false);
                setTimeout(() => setShowMuteIndicator(true), 10);
                setTimeout(() => setShowMuteIndicator(false), 1100);
            }
        }
        actionRef.current = null;
    };

    // Swipe Handling
    const handleTouchStart = (e) => {
        touchStartY.current = e.touches[0].clientY;
        setIsDragging(false);
    };

    const handleTouchMove = (e) => {
        // If we are scrolling inside the comments list, don't drag the sheet unless at top
        const scrollable = e.target.closest('.comments-list');
        const isAtTop = !scrollable || scrollable.scrollTop <= 0;
        
        if (!isAtTop) return;

        const currentY = e.touches[0].clientY;
        const delta = currentY - touchStartY.current;

        if (delta > 0) {
            // Dragging down
            setDragOffset(delta);
            setIsDragging(true);
        }
    };

    const handleTouchEnd = (e) => {
        if (isDragging) {
            if (dragOffset > 100) {
                setShowComments(false);
            }
            setIsDragging(false);
            setDragOffset(0);
        }
    };

    // Calculate dynamic styles for resize
    const sheetHeight = window.innerHeight * 0.7; // Approx sheet height
    const dragProgress = isDragging ? Math.min(Math.max(dragOffset / sheetHeight, 0), 1) : 0;
    // contentHeight goes from 30% (open) to 100% (closed) based on drag
    // 30 + (70 * progress)
    const contentHeight = 30 + (70 * dragProgress);

    // Conditional Rendering for Performance on Mobile
    if (!shouldLoad) {
        return (
            <div className="reel-page" style={{display:'flex', alignItems:'center', justifyContent:'center'}}>
                <div className="spinner"></div>
            </div>
        );
    }

    return (
        <div 
            className={`reel-page ${showComments ? 'comments-open' : ''}`} 
            onPointerDown={handlePointerDown} 
            onPointerUp={handlePointerUp} 
            onPointerLeave={handlePointerUp} 
            onPointerCancel={handlePointerUp} 
            onContextMenu={e => e.preventDefault()}
        >
            <div 
                className="reel-content"
                style={{
                    height: isDragging ? `${contentHeight}%` : undefined,
                    transition: isDragging ? 'none' : undefined
                }}
            >
                {isVideo ? (
                    <video 
                        ref={videoRef} 
                        src={meme.url} 
                        loop 
                        playsInline 
                        muted={false} 
                        className="reel-media" 
                        preload="auto" 
                        controls={false}
                        disableRemotePlayback={true}
                        disablePictureInPicture={true}
                        controlsList="nodownload noremoteplayback noplaybackrate"
                    />
                ) : (
                    <img src={meme.url} className="reel-media" loading="lazy" />
                )}
                {isVideo && <ReelProgressBar videoRef={videoRef} />}
                {showSpeedIndicator && <div className="speed-indicator"><i className="ri-speed-fill"></i><span>2x Speed</span></div>}
                {showMuteIndicator && <div className="mute-indicator"><i className={isMuted ? "ri-volume-mute-fill" : "ri-volume-up-fill"}></i></div>}
            </div>
            <div className="reel-ui-layer">
                <div className="reel-right-actions">
                    {shouldLoad && <ReelLiveStats meme={meme} onOpenComments={() => setShowComments(true)} />}
                </div>
                <div className="reel-info">
                    <div className="reel-username"><img src={`https://images.websim.com/avatar/${meme.username}`} className="reel-avatar" onError={(e) => e.target.src = 'https://images.websim.com/avatar/default'}/><span>{meme.username}</span></div>
                    <div className="reel-title">{meme.name}</div>
                    {meme.description && (
                        <div 
                            className={`reel-desc ${expandedDesc ? 'expanded' : ''}`} 
                            onClick={(e) => { e.stopPropagation(); setExpandedDesc(!expandedDesc); }}
                        >
                            {meme.description}
                        </div>
                    )}
                </div>
            </div>
            <div 
                className={`reel-comments-sheet ${showComments ? 'open' : ''}`} 
                onClick={e => e.stopPropagation()}
                ref={sheetRef}
                style={{ 
                    transform: isDragging ? `translateY(${dragOffset}px)` : undefined,
                    transition: isDragging ? 'none' : undefined 
                }}
            >
                <div 
                    className="reel-sheet-header" 
                    onTouchStart={handleTouchStart}
                    onTouchMove={handleTouchMove}
                    onTouchEnd={handleTouchEnd}
                >
                    <div className="reel-sheet-handle"></div>
                    <span>Comments</span>
                    <button className="reel-sheet-close" onClick={() => setShowComments(false)}><i className="ri-close-line"></i></button>
                </div>
                <div 
                    style={{flex: 1, overflow: 'hidden', display:'flex', flexDirection:'column'}}
                    onTouchStart={handleTouchStart}
                    onTouchMove={handleTouchMove}
                    onTouchEnd={handleTouchEnd}
                >
                    {showComments && <CommentSection meme={meme} showAlert={showAlert} isMinas={isMinas} />}
                </div>
            </div>
        </div>
    );
}