window.AdminDashboard = function({ onClose, showAlert, memes, onSelectMeme }) {
    const { useState, useEffect } = React;
    const [activeTab, setActiveTab] = useState('flagged');
    const [flaggedComments, setFlaggedComments] = useState([]);
    const [bannedUsers, setBannedUsers] = useState([]);
    const [recentComments, setRecentComments] = useState([]);
    const [recentLikes, setRecentLikes] = useState([]);
    const [warnedUserStats, setWarnedUserStats] = useState([]);

    useEffect(() => {
        // CHECKPOINT: Verify access on mount
        const verify = async () => {
            const isAdmin = await window.verifyAdmin();
            if (!isAdmin) {
                onClose();
                window.enforceSecurityCheckpoint();
            } else {
                loadData();
            }
        };
        verify();
        
        const interval = setInterval(loadData, 5000); // Poll every 5s
        return () => clearInterval(interval);
    }, [activeTab]);

    const loadData = async () => {
        // Silent checkpoint during polling
        if (!(await window.verifyAdmin())) { onClose(); return; }

        if (activeTab === 'flagged') {
            const comments = await room.collection('comment').filter({ flagged: true }).getList();
            setFlaggedComments(comments.reverse());
        } else if (activeTab === 'banned') {
            const banned = await room.collection('banned_user').getList();
            setBannedUsers(banned.reverse());
        } else if (activeTab === 'recent') {
            const comments = await room.collection('comment').getList();
            setRecentComments(comments.slice(0, 50)); // Get last 50
        } else if (activeTab === 'likes') {
            const likes = await room.collection('reaction').getList();
            setRecentLikes(likes.slice(0, 50));
        } else if (activeTab === 'warned') {
            const allWarnings = await room.collection('user_warning').getList();
            const map = {};
            // descending sort by date to get latest easily
            allWarnings.sort((a,b) => new Date(b.created_at) - new Date(a.created_at));
            
            allWarnings.forEach(w => {
                if (!map[w.target_username]) {
                    map[w.target_username] = {
                        username: w.target_username,
                        count: 0,
                        latestReason: w.reason,
                        latestDate: w.created_at
                    };
                }
                map[w.target_username].count++;
            });
            setWarnedUserStats(Object.values(map));
        }
    };

    const handleAllow = async (commentId) => {
        await room.collection('comment').update(commentId, { flagged: false });
        loadData();
        window.playSound('success');
    };

    const handleDeleteComment = async (commentId) => {
        if (!(await window.verifyAdmin())) return;
        showAlert('Delete Comment', 'Are you sure?', async () => {
            if (!(await window.verifyAdmin())) return;
            await room.collection('comment').delete(commentId);
            loadData();
        }, true, 'Delete', 'confirm');
    };

    const handleBanUser = async (username) => {
        if (!(await window.verifyAdmin())) return;
        if (!username) return;
        if(username === 'minas_cool') return showAlert('Error', "Can't ban owner", () => {}, false, 'OK', 'alert');
        
        showAlert('Ban User', `Enter reason for banning ${username}:`, (reason) => {
            if (!reason) return;
            showAlert('Confirm Ban', `Ban ${username} for "${reason}"?`, async () => {
                if (!(await window.verifyAdmin())) return;
                await room.collection('banned_user').create({ banned_username: username, reason });
                loadData();
                window.playSound('success');
            }, true, 'BAN', 'confirm');
        }, false, 'Next', 'prompt');
    };

    const handleWarnUser = async (username) => {
        if (!username) return;
        if(username === 'minas_cool') return showAlert('Error', "Can't warn owner", () => {}, false, 'OK', 'alert');

        showAlert('Warn User', `Enter warning reason for ${username}:`, (reason) => {
            if (!reason) return;
            showAlert('Confirm Warning', `Issue warning to ${username} for "${reason}"?`, async () => {
                await room.collection('user_warning').create({ 
                    target_username: username, 
                    reason,
                    acknowledged: false,
                    created_at: new Date().toISOString()
                });
                window.playSound('success');
            }, false, 'Issue Warning', 'confirm');
        }, false, 'Next', 'prompt');
    };

    const handleUnban = async (id, username) => {
        showAlert('Unban User', `Unban ${username}?`, async () => {
            await room.collection('banned_user').delete(id);
            loadData();
            window.playSound('success');
        }, false, 'Unban', 'confirm');
    };

    const handleClearWarnings = async (username) => {
        if (!(await window.verifyAdmin())) return;
        showAlert('Clear Warnings', `Are you sure you want to clear all warnings for ${username}?`, async () => {
            if (!(await window.verifyAdmin())) return;
            try {
                const warnings = await room.collection('user_warning').filter({ target_username: username }).getList();
                for (const w of warnings) {
                    await room.collection('user_warning').delete(w.id);
                }
                loadData();
                window.playSound('success');
            } catch (e) {
                console.error("Failed to clear warnings", e);
            }
        }, true, 'Clear', 'confirm');
    };

    return (
        <div className="modal-overlay" style={{zIndex: 200000}}>
            <div className="modal-content" style={{maxWidth: '800px', height: '80vh', display: 'flex', flexDirection: 'column'}}>
                <div className="modal-header" style={{zIndex: 10, position: 'relative'}}>
                    <h3 className="modal-title" style={{color: 'var(--accent)'}}>ADMIN DASHBOARD</h3>
                    <button className="close-btn" onClick={onClose}><i className="ri-close-line"></i></button>
                </div>
                
                <div style={{display: 'flex', gap: '10px', marginBottom: '20px', borderBottom: '1px solid #333', paddingBottom: '15px', paddingTop: '5px', overflowX: 'auto', position: 'relative', zIndex: 10}}>
                    <button className={`tab-btn ${activeTab === 'flagged' ? 'active' : ''}`} onClick={() => setActiveTab('flagged')}>Flagged</button>
                    <button className={`tab-btn ${activeTab === 'warned' ? 'active' : ''}`} onClick={() => setActiveTab('warned')}>Warned</button>
                    <button className={`tab-btn ${activeTab === 'banned' ? 'active' : ''}`} onClick={() => setActiveTab('banned')}>Banned</button>
                    <button className={`tab-btn ${activeTab === 'recent' ? 'active' : ''}`} onClick={() => setActiveTab('recent')}>Comments</button>
                    <button className={`tab-btn ${activeTab === 'likes' ? 'active' : ''}`} onClick={() => setActiveTab('likes')}>Likes</button>
                </div>

                <div style={{flex: 1, overflowY: 'auto', paddingRight: '5px'}}>
                    {activeTab === 'flagged' && (
                        <div className="admin-list">
                            {flaggedComments.length === 0 ? <p className="empty-msg">No flagged comments.</p> : flaggedComments.map(c => (
                                <div key={c.id} className="admin-item">
                                    <div className="item-header">
                                        <span className="user-tag">{c.username}</span>
                                        <span className="time-tag">{new Date(c.created_at).toLocaleString()}</span>
                                    </div>
                                    <div className="item-content flagged-content">
                                        "{c.text}"
                                        {c.media_url && (
                                            <div style={{marginTop: '5px'}}>
                                                {c.media_type && c.media_type.startsWith('video/') ? 
                                                    <video src={c.media_url} muted loop autoPlay style={{height:'60px', borderRadius:'4px'}} /> : 
                                                    <img src={c.media_url} style={{height:'60px', borderRadius:'4px'}} />
                                                }
                                            </div>
                                        )}
                                    </div>
                                    {(() => {
                                        const meme = memes ? memes.find(m => m.id === c.meme_id) : null;
                                        return meme ? (
                                            <div className="context-link" onClick={() => { if(onSelectMeme) { onSelectMeme(meme, c.id); onClose(); } }}>
                                                <i className="ri-image-line"></i> on <span>{meme.name || 'Untitled'}</span>
                                            </div>
                                        ) : null;
                                    })()}
                                    <div className="item-actions">
                                        <button className="admin-action-btn safe" onClick={() => handleAllow(c.id)}>Ignore</button>
                                        <button className="admin-action-btn danger" onClick={() => handleDeleteComment(c.id)}>Delete</button>
                                        {c.username !== 'minas_cool' && (
                                            <>
                                                <button className="admin-action-btn warning" onClick={() => handleWarnUser(c.username)} style={{background:'#ff9900', color:'black'}}>Warn</button>
                                                <button className="admin-action-btn danger" onClick={() => handleBanUser(c.username)}>Ban</button>
                                            </>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {activeTab === 'warned' && (
                        <div className="admin-list">
                            {warnedUserStats.length === 0 ? <p className="empty-msg">No warned users.</p> : warnedUserStats.map(stat => (
                                <div key={stat.username} className="admin-item">
                                    <div className="item-header">
                                        <span className="user-tag">{stat.username}</span>
                                        <span className="time-tag">Latest: {new Date(stat.latestDate).toLocaleDateString()}</span>
                                    </div>
                                    <div className="item-content">
                                        <div style={{marginBottom:'5px'}}>
                                            <span style={{background: '#ff9900', color: 'black', padding: '2px 6px', borderRadius: '4px', fontWeight: 'bold', fontSize: '0.8rem', marginRight: '8px'}}>
                                                {stat.count} WARNING{stat.count !== 1 ? 'S' : ''}
                                            </span>
                                        </div>
                                        <div style={{color: '#ffcc00'}}>Latest Reason: {stat.latestReason}</div>
                                    </div>
                                    <div className="item-actions">
                                        <button className="admin-action-btn safe" onClick={() => handleClearWarnings(stat.username)}>Clear Warns</button>
                                        <button className="admin-action-btn danger" onClick={() => handleBanUser(stat.username)}>Ban User</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {activeTab === 'banned' && (
                        <div className="admin-list">
                            {bannedUsers.length === 0 ? <p className="empty-msg">No banned users.</p> : bannedUsers.map(u => (
                                <div key={u.id} className="admin-item">
                                    <div className="item-header">
                                        <span className="user-tag">{u.banned_username || u.username}</span>
                                        <span className="time-tag">Banned on {new Date(u.created_at).toLocaleDateString()}</span>
                                    </div>
                                    <div className="item-content" style={{color: '#ff6b6b'}}>
                                        Reason: {u.reason || "No reason specified"}
                                    </div>
                                    <div className="item-actions">
                                        <button className="admin-action-btn safe" onClick={() => handleUnban(u.id, u.banned_username || u.username)}>Unban User</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {activeTab === 'recent' && (
                        <div className="admin-list">
                            {recentComments.length === 0 ? <p className="empty-msg">No recent comments.</p> : recentComments.map(c => {
                                const meme = memes ? memes.find(m => m.id === c.meme_id) : null;
                                return (
                                    <div key={c.id} className="admin-item">
                                        <div className="item-header">
                                            <span className="user-tag">{c.username}</span>
                                            <span className="time-tag">{new Date(c.created_at).toLocaleString()}</span>
                                            {c.flagged && <span style={{color: 'red', marginLeft: '10px'}}>[FLAGGED]</span>}
                                        </div>
                                        <div className="item-content">
                                            {c.text}
                                            {c.media_url && (
                                                <div style={{marginTop: '5px'}}>
                                                    {c.media_type && c.media_type.startsWith('video/') ? 
                                                        <video src={c.media_url} muted loop autoPlay style={{height:'60px', borderRadius:'4px'}} /> : 
                                                        <img src={c.media_url} style={{height:'60px', borderRadius:'4px'}} />
                                                    }
                                                </div>
                                            )}
                                        </div>
                                        {meme && (
                                            <div className="context-link" onClick={() => onSelectMeme && onSelectMeme(meme, c.id)}>
                                                <i className="ri-image-line"></i> on <span>{meme.name || 'Untitled'}</span>
                                            </div>
                                        )}
                                        <div className="item-actions">
                                            <button className="admin-action-btn danger" onClick={() => handleDeleteComment(c.id)}>Delete</button>
                                            {c.username !== 'minas_cool' && (
                                                <>
                                                    <button className="admin-action-btn warning" onClick={() => handleWarnUser(c.username)} style={{background:'#ff9900', color:'black'}}>Warn</button>
                                                    <button className="admin-action-btn danger" onClick={() => handleBanUser(c.username)}>Ban</button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {activeTab === 'likes' && (
                        <div className="admin-list">
                            {recentLikes.length === 0 ? <p className="empty-msg">No recent likes.</p> : recentLikes.map(l => {
                                const meme = memes ? memes.find(m => m.id === l.meme_id) : null;
                                return (
                                    <div key={l.id} className="admin-item">
                                        <div className="item-header">
                                            <span className="user-tag">{l.username}</span>
                                            <span className="time-tag">{new Date(l.created_at || Date.now()).toLocaleString()}</span>
                                        </div>
                                        <div className="item-content" style={{fontSize: '1.2rem'}}>
                                            {l.type || '🔥'}
                                        </div>
                                        {meme && (
                                            <div className="context-link" onClick={() => onSelectMeme && onSelectMeme(meme, null)}>
                                                <i className="ri-image-line"></i> on <span>{meme.name || 'Untitled'}</span>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
            <style>{`
                .tab-btn { 
                    background: rgba(255,255,255,0.05); 
                    border: 1px solid transparent; 
                    color: #888; 
                    padding: 10px 20px; 
                    cursor: pointer; 
                    font-family: var(--font-mono); 
                    font-weight: 700; 
                    text-transform: uppercase; 
                    border-radius: 8px; 
                    transition: all 0.2s;
                    min-height: 44px;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    user-select: none;
                }
                .tab-btn:hover { background: rgba(255,255,255,0.1); color: white; }
                .tab-btn.active { background: var(--accent); color: black; border-color: var(--accent); }
                .admin-item { background: rgba(255,255,255,0.03); border: 1px solid #333; padding: 15px; margin-bottom: 10px; border-radius: 8px; }
                .item-header { display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 0.8rem; font-family: var(--font-mono); color: #888; }
                .user-tag { color: white; font-weight: bold; }
                .item-content { margin-bottom: 12px; color: #ddd; white-space: pre-wrap; word-break: break-word; }
                .flagged-content { border-left: 2px solid red; padding-left: 10px; color: #ffcccc; }
                .item-actions { display: flex; gap: 10px; }
                .admin-action-btn { padding: 12px 20px; border-radius: 6px; border: none; font-size: 0.9rem; cursor: pointer; font-weight: bold; text-transform: uppercase; margin-top: 4px; }
                .admin-action-btn.safe { background: #2ecc71; color: black; }
                .admin-action-btn.danger { background: #e74c3c; color: white; }
                .empty-msg { text-align: center; color: #666; margin-top: 40px; }
                .context-link { margin-bottom: 12px; font-size: 0.85rem; color: var(--accent); cursor: pointer; display: flex; align-items: center; gap: 6px; width: fit-content; padding: 4px 8px; background: rgba(255,255,255,0.05); border-radius: 4px; transition: background 0.2s; }
                .context-link:hover { background: rgba(255,255,255,0.1); text-decoration: underline; }
                .context-link span { font-weight: 700; }
            `}</style>
        </div>
    );
}

