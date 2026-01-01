

window.ReelsView = function({ memes, onClose, showAlert, isMinas, show, stats }) {
    const { useState, useEffect, useRef } = React;
    const [reels, setReels] = useState([]);
    const [isScrollLocked, setIsScrollLocked] = useState(false);
    const [filter, setFilter] = useState('all');
    
    // Hack to expose minas check to child components without prop drilling deeply
    window.currentUserIsMinas = isMinas;
    const [activeIndex, setActiveIndex] = useState(0);
    const containerRef = useRef(null);
    const [queue, setQueue] = useState([]);
    const prevFilter = useRef('all');
    const hasInitialized = useRef(false);

    const shuffle = (array) => {
        const arr = [...array];
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    };

    useEffect(() => {
        if (!memes || memes.length === 0) return;

        // Force regeneration if filter changes or if we're hitting 'all' again to reset
        const filterChanged = prevFilter.current !== filter;
        
        // If the view is shown and we have content, we generally preserve state unless filter changed.
        // However, user complained about "can't see all memes", so let's make sure we include everything.
        if (hasInitialized.current && !filterChanged && reels.length > 0) {
            // Check if queue ran out? No, just keep as is to preserve scroll.
            return;
        }

        hasInitialized.current = true;
        prevFilter.current = filter;

        let filtered = [...memes];
        if (filter === 'video') filtered = memes.filter(m => (m.type && m.type.startsWith('video/')) || m.type === 'image/gif');
        else if (filter === 'image') filtered = memes.filter(m => (!m.type || !m.type.startsWith('video/')) && m.type !== 'image/gif');
        
        if (filtered.length === 0) {
            setReels([]);
            setQueue([]);
            return;
        }

        // Shuffle all, but ensure we have everything in the queue
        const fullDeck = shuffle(filtered);
        const initialChunk = fullDeck.splice(0, 3);
        setReels(initialChunk); 
        setQueue(fullDeck);
        setActiveIndex(0);
        if (containerRef.current) containerRef.current.scrollTop = 0;
    }, [memes, filter]);

    const loadMore = () => {
        if (!memes || memes.length === 0) return;
        let currentQueue = [...queue];
        if (currentQueue.length === 0) {
            let filtered = memes;
            if (filter === 'video') filtered = memes.filter(m => (m.type && m.type.startsWith('video/')) || m.type === 'image/gif');
            else if (filter === 'image') filtered = memes.filter(m => (!m.type || !m.type.startsWith('video/')) && m.type !== 'image/gif');
            
            if (filtered.length === 0) return;

            const lastMeme = reels.length > 0 ? reels[reels.length - 1] : null;
            let newDeck = shuffle(filtered);
            if (lastMeme && newDeck.length > 1 && newDeck[0].id === lastMeme.id) { const first = newDeck.shift(); newDeck.push(first); }
            currentQueue = newDeck;
        }
        const next = currentQueue.shift();
        setQueue(currentQueue);
        if (next) setReels(prev => [...prev, next]);
    };

    const handleScroll = (e) => {
        if (isScrollLocked) return;
        const container = e.target;
        const index = Math.round(container.scrollTop / container.clientHeight);
        if (index !== activeIndex) setActiveIndex(index);
        if (container.scrollHeight - container.scrollTop <= container.clientHeight * 1.5) loadMore();
    };

    return (
        <div className="reels-overlay" style={{display: show ? 'flex' : 'none'}}>
            <button className="reel-close" onClick={onClose} style={{zIndex: 500}}><i className="ri-close-line"></i></button>
            
            <div className="reels-filter-bar">
                <button className={`filter-chip ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>All</button>
                <button className={`filter-chip ${filter === 'video' ? 'active' : ''}`} onClick={() => setFilter('video')}>Videos/GIFs</button>
                <button className={`filter-chip ${filter === 'image' ? 'active' : ''}`} onClick={() => setFilter('image')}>Images</button>
            </div>

            {reels.length === 0 ? (
                <div style={{color:'white', display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', width: '100%'}}>
                    {memes ? 'No content found for filter.' : 'Loading...'}
                </div>
            ) : (
                <div 
                    className="reel-scroll-container" 
                    ref={containerRef} 
                    onScroll={handleScroll}
                    style={{ overflowY: isScrollLocked ? 'hidden' : 'scroll' }}
                >
                    {reels.map((meme, i) => {
                        // Virtualization logic: Only render heavy media for neighbors
                        const shouldLoad = Math.abs(i - activeIndex) <= 1;
                        return (
                            <ReelItem 
                                key={`${meme.id}-${i}`} 
                                meme={meme} 
                                isActive={i === activeIndex} 
                                showAlert={showAlert} 
                                isMinas={isMinas} 
                                setScrollLocked={setIsScrollLocked}
                                show={show}
                                shouldLoad={shouldLoad}
                                stats={stats ? stats[meme.id] : null}
                            />
                        );
                    })}
                </div>
            )}
        </div>
    );
}

