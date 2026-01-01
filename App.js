window.App = function() {
    const { useState, useEffect, useMemo } = React;
    const user = useCurrentUser();
    const memes = useMemes();
    const bannedUsers = useBannedUsers();
    const warnings = useUserWarnings();
    const { stats, trending } = useMemeStats(memes);

    // Hooks must be unconditional
    const [selectedMeme, setSelectedMeme] = useState(null);
    const [highlightedCommentId, setHighlightedCommentId] = useState(null);

    // SECURITY: Periodic Integrity Check
    useEffect(() => {
        const check = async () => {
            await window.enforceSecurityCheckpoint();
        };
        const interval = setInterval(check, 10000); // Check every 10s
        check(); // Initial check
        return () => clearInterval(interval);
    }, []);
    const [highlightColor, setHighlightColor] = useState(null);
    const [showUpload, setShowUpload] = useState(false);
    const [localAckWarnings, setLocalAckWarnings] = useState(new Set());
    const [showAdmin, setShowAdmin] = useState(false);
    const [showNotifications, setShowNotifications] = useState(false);
    const notifications = useNotifications();
    const unreadCount = notifications ? notifications.filter(n => !n.read).length : 0;
    const [viewMode, setViewMode] = useState('grid');
    const [searchQuery, setSearchQuery] = useState('');
    const [filterType, setFilterType] = useState('all'); // all, image, video
    const [sortOrder, setSortOrder] = useState('latest'); // latest, oldest, views_desc, views_asc
    const [showSortMenu, setShowSortMenu] = useState(false);
    const [alertConfig, setAlertConfig] = useState(null);
    // const [displayLimit, setDisplayLimit] = useState(100); // Pagination removed by request

    useEffect(() => {
        const logVisitor = async () => {
            const u = await window.websim.getCurrentUser();
            if (u) {
                const visits = await room.collection('visitor').filter({username: u.username}).getList();
                if (visits.length === 0) await room.collection('visitor').create({ username: u.username, last_seen: new Date().toISOString() });
            }
        };
        logVisitor();
    }, []);

    const showAlert = (title, msg, onConfirm, isDanger = false, confirmText = null, type = 'confirm') => {
        setAlertConfig({ title, msg, onConfirm, isDanger, confirmText, type });
    };

    const isMinas = user && user.username === 'minas_cool';

    const totalMemes = memes ? memes.length : 0;
    // Gifs are now counted as videos per user request
    const videoCount = memes ? memes.filter(m => (m.type && m.type.startsWith('video/')) || m.type === 'image/gif').length : 0;
    const imageCount = totalMemes - videoCount;

    // Memoize filtering to provide stable reference for effects
    const filteredMemes = useMemo(() => {
        if (!memes) return [];
        let result = memes.filter(meme => {
            const isVideoOrGif = (meme.type && meme.type.startsWith('video/')) || meme.type === 'image/gif';

            // Filter by Type
            if (filterType === 'image' && isVideoOrGif) return false;
            if (filterType === 'video' && !isVideoOrGif) return false;
            
            // Filter by Search
            if (!searchQuery) return true;
            const q = searchQuery.toLowerCase();
            const content = `${meme.name} ${meme.description || ''} ${meme.filename}`.toLowerCase();
            return content.includes(q);
        });

        // Sorting
        result.sort((a, b) => {
            if (sortOrder === 'latest') return new Date(b.created_at || b.uploadedAt) - new Date(a.created_at || a.uploadedAt);
            if (sortOrder === 'oldest') return new Date(a.created_at || a.uploadedAt) - new Date(b.created_at || b.uploadedAt);
            
            const getViews = (id) => (stats && stats[id] ? stats[id].views || 0 : 0);
            
            if (sortOrder === 'views_desc') return getViews(b.id) - getViews(a.id);
            if (sortOrder === 'views_asc') return getViews(a.id) - getViews(b.id);
            
            return 0;
        });

        return result;
    }, [memes, filterType, searchQuery, sortOrder, stats]);

    const getSortLabel = () => {
        switch(sortOrder) {
            case 'latest': return 'Latest';
            case 'oldest': return 'Oldest';
            case 'views_desc': return 'Most Views';
            case 'views_asc': return 'Least Views';
            default: return 'Sort';
        }
    };

    useEffect(() => {
        window.scrollTo(0, 0);
    }, [filterType, searchQuery, viewMode, sortOrder]);

    const handleRandom = () => {
        playSound('click');
        const pool = filteredMemes && filteredMemes.length > 0 ? filteredMemes : memes;
        if (!pool || pool.length === 0) return;
        const randomIndex = Math.floor(Math.random() * pool.length);
        setSelectedMeme(pool[randomIndex]);
    };

    // --- Conditional Rendering logic moved to end ---
    
    // Ensure admin-only features are closed for non-admins (Double Check)
    React.useEffect(() => {
        const validateAdminState = async () => {
            if (showAdmin || showUpload) {
                const isAdmin = await window.verifyAdmin();
                if (!isAdmin) {
                    setShowAdmin(false);
                    setShowUpload(false);
                    // Force re-auth check
                    window.enforceSecurityCheckpoint(); 
                }
            }
        };
        validateAdminState();
    }, [showAdmin, showUpload, isMinas]);
    
    // Check ban status (Robust check)
    const banRecord = useMemo(() => {
        if (!user || !bannedUsers || !bannedUsers.length) return null;
        return bannedUsers.find(b => 
            b.banned_username && 
            user.username && 
            b.banned_username.toLowerCase() === user.username.toLowerCase()
        );
    }, [user, bannedUsers]);

    if (banRecord) {
        if (user.username === 'minas_cool') {
            // Auto-immunity for owner: Try to delete the record, but proceed to app regardless
            console.warn("Owner immunity active. Ignoring ban record.");
            room.collection('banned_user').delete(banRecord.id).catch(e => console.warn("Could not auto-delete ban record (permissions):", e));
        } else {
            return <BanScreen reason={banRecord.reason} />;
        }
    }

    // Check for Warnings (with optimistic local filtering)
    const activeWarnings = warnings ? warnings.filter(w => !localAckWarnings.has(w.id)) : [];
    if (activeWarnings.length > 0) {
        const currentWarning = activeWarnings[0];
        return <WarningScreen 
            warning={currentWarning} 
            onAcknowledge={async () => {
                // Optimistic update to hide instantly
                setLocalAckWarnings(prev => new Set(prev).add(currentWarning.id));
                try {
                    // Create receipt because users cannot update Admin-owned warning records
                    await room.collection('warning_receipt').create({
                        warning_id: currentWarning.id,
                        username: user.username,
                        acknowledged_at: new Date().toISOString()
                    });
                    playSound('success');
                } catch (e) {
                    console.error("Failed to acknowledge warning", e);
                }
            }} 
        />;
    }

    // Check for standalone mode
    const params = new URLSearchParams(window.location.search);
    const standaloneMemeId = params.get('meme');
    const mode = params.get('mode');

    if (mode === 'standalone' && standaloneMemeId) {
        const meme = memes ? memes.find(m => m.id === standaloneMemeId) : null;
        return <StandaloneViewer meme={meme} />;
    }

    const visibleMemes = filteredMemes; // Showing all memes without slicing

    return (
        <div className="app-container">
            <FullscreenEnforcer />
            <ClickParticles />
            <header className="header">
                <div className="brand-section">
                    <div className="brand" onClick={handleRandom} title="I'm feeling lucky" style={{cursor:'pointer'}}>
                        <span>Meme Stash</span>{isMinas && <span className="brand-badge">ADMIN</span>}
                    </div>
                </div>
                <div className="stats-ticker">
                    <div className={`stat-group clickable ${filterType === 'all' ? 'active' : ''}`} onClick={() => setFilterType('all')}><span className="stat-label">ALL</span><span className="stat-num">{totalMemes}</span></div>
                    <div className="stat-divider"></div>
                    <div className={`stat-group clickable ${filterType === 'image' ? 'active' : ''}`} onClick={() => setFilterType('image')}><span className="stat-label">IMG</span><span className="stat-num">{imageCount}</span></div>
                    <div className="stat-divider"></div>
                    <div className={`stat-group clickable ${filterType === 'video' ? 'active' : ''}`} onClick={() => setFilterType('video')}><span className="stat-label">VID</span><span className="stat-num">{videoCount}</span></div>
                </div>
                <div className="header-right">
                    <button className="random-btn" onClick={handleRandom} title="Random Meme"><i className="ri-shuffle-fill"></i><span>Random</span></button>
                    <div className="search-box"><i className="ri-search-line"></i><input type="text" placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}/></div>
                    <div className="header-controls">
                        <div className="sort-container">
                            <button className={`sort-btn ${showSortMenu ? 'active' : ''}`} onClick={() => setShowSortMenu(!showSortMenu)} title="Sort By">
                                <i className="ri-sort-desc"></i>
                                <span>{getSortLabel()}</span>
                            </button>
                            {showSortMenu && (
                                <>
                                    <div className="sort-backdrop" onClick={() => setShowSortMenu(false)} />
                                    <div className="sort-dropdown">
                                        <button className={`sort-option ${sortOrder === 'latest' ? 'selected' : ''}`} onClick={() => { setSortOrder('latest'); setShowSortMenu(false); }}>
                                            Latest {sortOrder === 'latest' && <i className="ri-check-line"></i>}
                                        </button>
                                        <button className={`sort-option ${sortOrder === 'oldest' ? 'selected' : ''}`} onClick={() => { setSortOrder('oldest'); setShowSortMenu(false); }}>
                                            Oldest {sortOrder === 'oldest' && <i className="ri-check-line"></i>}
                                        </button>
                                        <button className={`sort-option ${sortOrder === 'views_desc' ? 'selected' : ''}`} onClick={() => { setSortOrder('views_desc'); setShowSortMenu(false); }}>
                                            Most Views {sortOrder === 'views_desc' && <i className="ri-check-line"></i>}
                                        </button>
                                        <button className={`sort-option ${sortOrder === 'views_asc' ? 'selected' : ''}`} onClick={() => { setSortOrder('views_asc'); setShowSortMenu(false); }}>
                                            Least Views {sortOrder === 'views_asc' && <i className="ri-check-line"></i>}
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>
                        <div className="view-switcher">
                            <button className={`view-btn ${viewMode === 'masonry' ? 'active' : ''}`} onClick={() => setViewMode('masonry')} title="Masonry"><i className="ri-layout-masonry-line"></i></button>
                            <button className={`view-btn ${viewMode === 'grid' ? 'active' : ''}`} onClick={() => setViewMode('grid')} title="Grid"><i className="ri-grid-line"></i></button>
                            <button className={`view-btn ${viewMode === 'phone' ? 'active' : ''}`} onClick={() => setViewMode('phone')} title="Phone"><i className="ri-apps-2-line"></i></button>
                            <button id="reels-mode-btn" className={`view-btn ${viewMode === 'reels' ? 'active' : ''}`} onClick={() => setViewMode('reels')} title="Reels" style={{color: viewMode === 'reels' ? '#ebff00' : ''}}><i className="ri-film-fill"></i></button>
                            <button id="favorites-mode-btn" className={`view-btn ${viewMode === 'favorites' ? 'active' : ''}`} onClick={() => setViewMode('favorites')} title="Community Favorites" style={{color: viewMode === 'favorites' ? 'gold' : ''}}><i className="ri-trophy-fill"></i></button>
                        </div>
                        <button 
                            className="view-btn notification-btn" 
                            onClick={() => setShowNotifications(true)}
                            title="Notifications"
                            style={{ position: 'relative' }}
                        >
                            <i className={unreadCount > 0 ? "ri-notification-3-fill" : "ri-notification-3-line"}></i>
                            {unreadCount > 0 && <span className="notification-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>}
                        </button>
                        {isMinas && (
                            <>
                                <button className="upload-trigger" onClick={() => setShowAdmin(true)} style={{borderColor: 'var(--accent)', color: 'var(--accent)'}}><i className="ri-admin-line"></i></button>
                                <button className="upload-trigger" onClick={() => setShowUpload(true)}><i className="ri-add-line"></i><span style={{display: window.innerWidth < 600 ? 'none' : 'inline'}}>Upload</span></button>
                            </>
                        )}
                    </div>
                </div>
            </header>

            <div style={{ display: (viewMode === 'reels' || viewMode === 'favorites') ? 'none' : 'block' }}>
                <main className={`gallery-grid view-${viewMode}`}>
                    {visibleMemes && visibleMemes.length > 0 ? (
                        visibleMemes.map(meme => (
                            <MemeCard 
                                key={meme.id} 
                                meme={meme} 
                                canManage={isMinas} 
                                onSelect={(m) => setSelectedMeme(m)} 
                                showAlert={showAlert} 
                                viewMode={viewMode} 
                                stats={stats[meme.id]}
                            />
                        ))
                    ) : (
                        <div className="empty-state"><i className="ri-gallery-line" style={{fontSize: '3rem', marginBottom: '1rem', display:'block'}}></i><p>No memes stashed yet.</p></div>
                    )}
                </main>
            </div>

            {viewMode === 'favorites' && (
                <CommunityFavorites trending={trending} onSelect={(id) => {
                    const m = memes?.find(x => x.id === id);
                    if(m) setSelectedMeme(m);
                }} />
            )}
            
            <ReelsView 
                memes={memes} 
                onClose={() => setViewMode('grid')} 
                showAlert={showAlert} 
                isMinas={isMinas}
                show={viewMode === 'reels'} 
                stats={stats}
            />

            <SetupWizard setViewMode={setViewMode} />
            {isMinas && <button className="fab-upload" onClick={() => { playSound('click'); setShowUpload(true); }}><i className="ri-add-line"></i></button>}
            {showUpload && <UploadModal onClose={() => setShowUpload(false)} />}
            {showAdmin && <AdminDashboard onClose={() => setShowAdmin(false)} showAlert={showAlert} memes={memes} onSelectMeme={(meme, commentId) => { setSelectedMeme(meme); setHighlightedCommentId(commentId); setShowAdmin(false); }} />}
            {showNotifications && <Notifications onClose={() => setShowNotifications(false)} onSelectMeme={(meme, commentId, color) => { setSelectedMeme(meme); setHighlightedCommentId(commentId); setHighlightColor(color); setShowNotifications(false); }} showAlert={showAlert} memes={memes} />}
            {selectedMeme && (
                <Lightbox 
                    src={selectedMeme.url} 
                    meme={selectedMeme} 
                    onClose={() => { setSelectedMeme(null); setHighlightedCommentId(null); setHighlightColor(null); }} 
                    showAlert={showAlert} 
                    isMinas={isMinas} 
                    highlightedCommentId={highlightedCommentId} 
                    highlightColor={highlightColor}
                />
            )}
            {alertConfig && <CustomAlert 
                title={alertConfig.title} 
                msg={alertConfig.msg} 
                onCancel={() => setAlertConfig(null)} 
                onConfirm={(val) => { alertConfig.onConfirm(val); setAlertConfig(null); }} 
                isDanger={alertConfig.isDanger} 
                confirmText={alertConfig.confirmText} 
                type={alertConfig.type} 
            />}
        </div>
    );
}

