window.CustomVideoPlayer = function({ src }) {
    const { useState, useEffect, useRef } = React;
    const videoRef = useRef(null);
    const progressRef = useRef(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [progress, setProgress] = useState(0);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [isMuted, setIsMuted] = useState(false);
    const [volume, setVolume] = useState(1);
    const [isScrubbing, setIsScrubbing] = useState(false);
    const lastTapRef = useRef(0);

    const wasPlayingRef = useRef(false);

    // Global drag handlers for smooth scrubbing
    useEffect(() => {
        if (!isScrubbing) return;

        const handleMove = (clientX) => {
             if (!progressRef.current || !videoRef.current) return;
             const rect = progressRef.current.getBoundingClientRect();
             const duration = videoRef.current.duration || 0;
             if (!duration) return;
             
             let percent = (clientX - rect.left) / rect.width;
             percent = Math.max(0, Math.min(1, percent));
             
             const newTime = percent * duration;
             setProgress(percent * 100);
             setCurrentTime(newTime);
             videoRef.current.currentTime = newTime;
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

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        const updateTime = () => {
            if (!isScrubbing) {
                setCurrentTime(video.currentTime);
                const pct = (video.currentTime / video.duration) * 100;
                setProgress(Number.isFinite(pct) ? pct : 0);
            }
        };

        const updateDuration = () => setDuration(video.duration);
        const onPlay = () => setIsPlaying(true);
        const onPause = () => setIsPlaying(false);
        const onVolumeChange = () => {
            setVolume(video.volume);
            setIsMuted(video.muted || video.volume === 0);
        };

        video.addEventListener('timeupdate', updateTime);
        video.addEventListener('loadedmetadata', updateDuration);
        video.addEventListener('play', onPlay);
        video.addEventListener('pause', onPause);
        video.addEventListener('volumechange', onVolumeChange);

        return () => {
            video.removeEventListener('timeupdate', updateTime);
            video.removeEventListener('loadedmetadata', updateDuration);
            video.removeEventListener('play', onPlay);
            video.removeEventListener('pause', onPause);
            video.removeEventListener('volumechange', onVolumeChange);
        };
    }, [isScrubbing]);

    const handleWrapperClick = (e) => {
        e.stopPropagation();
        const now = Date.now();
        const DOUBLE_TAP_DELAY = 300;
        
        if (now - lastTapRef.current < DOUBLE_TAP_DELAY) {
            const rect = e.currentTarget.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const width = rect.width;
            
            if (x < width * 0.35) {
                videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 5);
                playSound('click');
            } else if (x > width * 0.65) {
                videoRef.current.currentTime = Math.min(videoRef.current.duration, videoRef.current.currentTime + 5);
                playSound('click');
            } else {
                 togglePlay();
            }
        } else {
            togglePlay();
        }
        lastTapRef.current = now;
    };

    const togglePlay = (e) => {
        if(e) e.stopPropagation();
        const video = videoRef.current;
        if (video.paused) {
            video.play().catch(() => {});
        } else {
            video.pause();
        }
        playSound('click');
    };

    const toggleMute = (e) => {
        e.stopPropagation();
        videoRef.current.muted = !videoRef.current.muted;
    };

    const handleVolumeChange = (e) => {
        e.stopPropagation();
        const newVol = parseFloat(e.target.value);
        videoRef.current.volume = newVol;
        videoRef.current.muted = newVol === 0;
    };
    
    const startScrub = (clientX) => {
         setIsScrubbing(true);
         if (progressRef.current && videoRef.current) {
             wasPlayingRef.current = !videoRef.current.paused;
             videoRef.current.pause();

             const rect = progressRef.current.getBoundingClientRect();
             const duration = videoRef.current.duration || 0;
             let percent = (clientX - rect.left) / rect.width;
             percent = Math.max(0, Math.min(1, percent));
             setProgress(percent * 100);
             videoRef.current.currentTime = percent * duration;
         }
    };

    const formatTime = (time) => {
        if (!time || !Number.isFinite(time)) return "0:00";
        const minutes = Math.floor(time / 60);
        const seconds = Math.floor(time % 60);
        return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
    };

    return (
        <div 
            className={`video-wrapper ${!isPlaying ? 'paused' : ''} ${isScrubbing ? 'scrubbing' : ''}`}
            onClick={handleWrapperClick}
        >
            <video 
                ref={videoRef}
                src={src} 
                className="custom-video"
                playsInline
                autoPlay
            />
            <div className="big-play-btn"><i className="ri-play-fill"></i></div>
            <div className="video-controls" onClick={e => e.stopPropagation()}>
                <div 
                    className="progress-container"
                    ref={progressRef}
                    onMouseDown={(e) => { e.stopPropagation(); startScrub(e.clientX); }}
                    onTouchStart={(e) => { e.stopPropagation(); startScrub(e.touches[0].clientX); }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="progress-fill" style={{width: `${progress}%`}}>
                        <div className="progress-handle"></div>
                    </div>
                </div>
                <div className="controls-row">
                    <div className="left-controls">
                        <button className="control-btn" onClick={togglePlay}>
                            <i className={isPlaying ? "ri-pause-fill" : "ri-play-fill"}></i>
                        </button>
                        <div className="volume-control-group">
                            <button className="control-btn" onClick={toggleMute}>
                                <i className={isMuted ? "ri-volume-mute-fill" : (volume < 0.5 ? "ri-volume-down-fill" : "ri-volume-up-fill")}></i>
                            </button>
                            <input type="range" min="0" max="1" step="0.05" value={isMuted ? 0 : volume} onChange={handleVolumeChange} className="volume-slider"/>
                        </div>
                        <div className="time-display">{formatTime(currentTime)} / {formatTime(duration)}</div>
                    </div>
                    <div className="right-controls">
                        <button className="control-btn" onClick={(e) => {
                            e.stopPropagation();
                            if (document.fullscreenElement) document.exitFullscreen();
                            else videoRef.current.parentElement.requestFullscreen();
                        }}>
                            <i className="ri-fullscreen-line"></i>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

