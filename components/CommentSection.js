

window.CommentSection = function({ meme, showAlert, isMinas, highlightedCommentId, highlightColor }) {
    const { useState, useEffect, useRef } = React;
    const comments = useComments(meme.id);
    const bannedUsers = useBannedUsers();
    const visitors = useVisitors();
    const [newComment, setNewComment] = useState('');
    const [mediaFile, setMediaFile] = useState(null);
    const [isUploading, setIsUploading] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [editValue, setEditValue] = useState('');
    
    const [suggestions, setSuggestions] = useState([]);
    const [commandMode, setCommandMode] = useState(null);
    const [selectedIndex, setSelectedIndex] = useState(0);

    const user = useCurrentUser();
    const commentListRef = useRef(null);
    const fileInputRef = useRef(null);
    const textareaRef = useRef(null);

    const isAdmin = isMinas || (user && user.username === 'minas_cool');
    const isBanned = user && bannedUsers?.some(b => b.username === user.username);

    // Cache logic ... same as before
    useEffect(() => {
        if (comments) comments.forEach(c => allCommentersCache.add(c.username));
    }, [comments]);

    // Scroll logic
    useEffect(() => {
        if (highlightedCommentId && comments && comments.length > 0) {
            // Wait for render
            setTimeout(() => {
                const el = document.getElementById(`comment-${highlightedCommentId}`);
                if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    const cls = highlightColor === 'blue' ? 'highlight-blue' : 'highlight-pulse';
                    el.classList.add(cls);
                    setTimeout(() => el.classList.remove(cls), 4000);
                }
            }, 500);
        }
    }, [highlightedCommentId, comments, highlightColor]);

    // Textarea resize logic
    useEffect(() => {
        if(textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 120) + 'px';
        }
    }, [newComment]);

    // Admin commands logic ...
    useEffect(() => {
        if (!isAdmin) { setSuggestions([]); return; }
        const text = newComment;
        let mode = null;
        let query = '';
        if (text.startsWith('/ban ')) { mode = 'ban'; query = text.slice(5).toLowerCase(); }
        else if (text.startsWith('/unban ')) { mode = 'unban'; query = text.slice(7).toLowerCase(); }
        else if (text.startsWith('/warn ')) { mode = 'warn'; query = text.slice(6).toLowerCase(); }
        
        setCommandMode(mode);
        if (mode) {
            let source = [];
            if (mode === 'ban' || mode === 'warn') {
                const visitorNames = visitors ? visitors.map(v => v.username) : [];
                const combined = new Set([...visitorNames, ...Array.from(allCommentersCache)]);
                source = Array.from(combined).filter(u => u !== 'minas_cool'); 
            } else {
                source = bannedUsers ? bannedUsers.map(u => u.banned_username).filter(Boolean) : [];
            }
            const matches = source.filter(u => u && u.toLowerCase().startsWith(query));
            setSuggestions(matches);
            setSelectedIndex(0);
        } else {
            setSuggestions([]);
        }
    }, [newComment, isAdmin, bannedUsers]);

    const selectSuggestion = (username) => {
        if (!commandMode) return;
        let prefix = '';
        if (commandMode === 'ban') prefix = '/ban ';
        else if (commandMode === 'unban') prefix = '/unban ';
        else if (commandMode === 'warn') prefix = '/warn ';
        
        setNewComment(prefix + username + ' ');
        setSuggestions([]);
        setCommandMode(null);
        textareaRef.current.focus();
    };

    const handleKeyDown = (e) => {
        if (suggestions.length > 0) {
            if (e.key === 'ArrowDown') { e.preventDefault(); setSelectedIndex(i => (i + 1) % suggestions.length); } 
            else if (e.key === 'ArrowUp') { e.preventDefault(); setSelectedIndex(i => (i - 1 + suggestions.length) % suggestions.length); } 
            else if (e.key === 'Tab' || e.key === 'Enter') { e.preventDefault(); selectSuggestion(suggestions[selectedIndex]); }
        } else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(e); }
    };

    const handleFileSelect = (e) => {
        const file = e.target.files[0];
        if(!file) return;
        if (file.type.startsWith('video/')) {
            const video = document.createElement('video');
            video.preload = 'metadata';
            video.onloadedmetadata = function() {
                window.URL.revokeObjectURL(video.src);
                if (video.duration > 20) {
                    showAlert('Video too long', 'Max video length is 20 seconds for comments.', () => {}, true);
                    setMediaFile(null);
                } else { setMediaFile(file); }
            }
            video.src = URL.createObjectURL(file);
        } else { setMediaFile(file); }
    };

    const handleReply = async (parentId, text) => {
         const safety = window.checkContentSafety(text);
         if (!safety.allowed) { showAlert('Blocked', safety.reason, () => {}); return; }
         
         // Anti-Spam Check
         const spamCheck = checkSpam(text);
         if (!spamCheck.allowed) {
             showAlert('Spam Detected', spamCheck.reason, () => {});
             return;
         }

         const payload = {
             meme_id: meme.id,
             text: applyHomoglyphs(text),
             parent_id: parentId,
             created_at: new Date().toISOString(),
             flagged: safety.flagged || false,
             username: user.username // Explicitly store usually auto, but good for local logic
         };
         
         const newRecord = await room.collection('comment').create(payload);
         window.playSound('success');
         
         updateSpamStats(text, spamCheck.timestamps, spamCheck.recentTexts);

         // Notification Logic
         const parentComment = comments.find(c => c.id === parentId);
         if (parentComment && (parentComment.username !== user.username || user.username === 'minas_cool')) {
             await room.collection('notification').create({
                 target_username: parentComment.username,
                 source_username: user.username,
                 type: 'reply',
                 meme_id: meme.id,
                 comment_id: newRecord.id, // Link to the specific new reply so we can scroll to it
                 created_at: new Date().toISOString(),
                 read: false
             });
         }
    };

    // Anti-Spam Helpers
    const checkSpam = (text) => {
        const now = Date.now();
        
        // 1. Rate Limit: 5 comments per 45 seconds
        let timestamps = [];
        try { timestamps = JSON.parse(localStorage.getItem('spam_timestamps') || '[]'); } catch(e) {}
        // Filter out timestamps older than 45s
        timestamps = timestamps.filter(t => now - t < 45000);
        
        if (timestamps.length >= 5) {
            return { allowed: false, reason: "Slow down! You're commenting too fast (limit: 5 comments / 45s)." };
        }

        // 2. Duplicate Check: > 3 times
        let recentTexts = [];
        try { recentTexts = JSON.parse(localStorage.getItem('spam_texts') || '[]'); } catch(e) {}
        
        // Count occurrences of this EXACT text in recent history
        const sameCount = recentTexts.filter(t => t === text).length;
        if (sameCount >= 3) {
             return { allowed: false, reason: "Spam detected: You've posted this exact comment too many times." };
        }
        
        return { allowed: true, timestamps, recentTexts };
    };

    const updateSpamStats = (text, timestamps, recentTexts) => {
        const now = Date.now();
        // Update timestamps
        timestamps.push(now);
        localStorage.setItem('spam_timestamps', JSON.stringify(timestamps));
        
        // Update texts (keep last 20)
        recentTexts.push(text);
        if (recentTexts.length > 20) recentTexts.shift();
        localStorage.setItem('spam_texts', JSON.stringify(recentTexts));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isBanned) return;
        const text = newComment.trim();
        if (!text && !mediaFile) return;

        // Admin commands logic...
        if (isAdmin && (text.startsWith('/ban ') || text.startsWith('/unban ') || text.startsWith('/warn '))) {
             // CHECKPOINT: Re-verify admin status for commands
             if (!(await window.verifyAdmin())) {
                 window.enforceSecurityCheckpoint();
                 return;
             }

             // ... existing admin logic ...
             const parts = text.split(' ');
             const cmd = parts[0];
             const targetUser = parts[1];
             const reason = parts.slice(2).join(' ') || "No reason provided";
             
             if (!targetUser) return;

             if (cmd === '/ban') {
                 if (targetUser === 'minas_cool') showAlert('Error', "Can't ban owner.", ()=>{});
                 else handleBan(targetUser, reason);
             } else if (cmd === '/warn') {
                 if (targetUser === 'minas_cool') showAlert('Error', "Can't warn owner.", ()=>{});
                 else {
                     await room.collection('user_warning').create({ 
                         target_username: targetUser, 
                         reason,
                         acknowledged: false,
                         created_at: new Date().toISOString()
                     });
                     showAlert('Success', `Warned ${targetUser}: ${reason}`, ()=>{});
                     window.playSound('success');
                 }
             } else if (cmd === '/unban') {
                 const br = bannedUsers.find(b => b.banned_username === targetUser);
                 if (br) { await room.collection('banned_user').delete(br.id); showAlert('Success', 'Unbanned.', ()=>{}); }
                 else { showAlert('Error', 'User not found in ban list.', ()=>{}); }
             }
             setNewComment(''); return;
        }

        const safety = window.checkContentSafety(text);
        if (!safety.allowed) { showAlert('Blocked', safety.reason, () => {}); return; }

        // Anti-Spam Check (Skip for media uploads without text)
        let spamCheck = { allowed: true };
        if (text) {
            spamCheck = checkSpam(text);
            if (!spamCheck.allowed) {
                showAlert('Spam Detected', spamCheck.reason, () => {});
                return;
            }
        }

        setIsUploading(true);
        try {
            let mediaUrl = null, mediaType = null;
            if (mediaFile) {
                mediaUrl = await window.websim.upload(mediaFile);
                mediaType = mediaFile.type;
            }
            
            await room.collection('comment').create({
                meme_id: meme.id,
                text: applyHomoglyphs(text),
                media_url: mediaUrl,
                media_type: mediaType,
                created_at: new Date().toISOString(),
                flagged: safety.flagged || false
            });

            if (text) {
                updateSpamStats(text, spamCheck.timestamps, spamCheck.recentTexts);
            }
            
            setNewComment(''); 
            setMediaFile(null);
            setTimeout(() => {
                if (commentListRef.current) {
                    commentListRef.current.scrollTo({ top: commentListRef.current.scrollHeight, behavior: 'smooth' });
                }
            }, 100);
            playSound('success');
        } catch (err) {
            console.error(err);
            showAlert('Error', 'Failed to post comment.', () => {});
        } finally { setIsUploading(false); }
    };

    const startEdit = (c) => { setEditingId(c.id); setEditValue(c.text || ''); };
    const saveEdit = async () => {
        if (!editingId) return;
        await room.collection('comment').update(editingId, { text: applyHomoglyphs(editValue.trim()), edited: true });
        setEditingId(null); setEditValue('');
    };
    const getDescendants = (rootId) => {
        const children = comments.filter(c => c.parent_id === rootId);
        let ids = [];
        children.forEach(child => {
            ids.push(child.id);
            ids = [...ids, ...getDescendants(child.id)];
        });
        return ids;
    };

    const handleDelete = (id) => showAlert('Delete Comment?', 'Permanently? This will delete all replies.', async () => { 
        const allIds = [id, ...getDescendants(id)];
        for (const cid of allIds) {
            await room.collection('comment').delete(cid).catch(console.error);
        }
    }, true, 'Delete');
    
    const handleReport = async (id) => {
        // Optimistic UI for report? No need, just silent or toast.
        await room.collection('comment').update(id, { flagged: true });
        showAlert('Reported', 'This comment has been flagged for admin review.', () => {});
    };

    const handleBan = async (username, providedReason = null) => {
        if (!(await window.verifyAdmin())) return;
        if (username === 'minas_cool') return;
        
        const doBan = (reason) => {
            showAlert('Ban User?', `Confirm ban for ${username}?`, async () => {
                if (await window.verifyAdmin()) {
                    await room.collection('banned_user').create({ banned_username: username, reason });
                    playSound('success');
                }
            }, true, 'BAN', 'confirm');
        };

        if (providedReason) {
            doBan(providedReason);
        } else {
            showAlert('Ban User', `Enter reason for banning ${username}:`, (reason) => {
                if(reason) doBan(reason);
            }, true, 'Next', 'prompt');
        }
    };

    const handleWarn = (username) => {
        if (username === 'minas_cool') return showAlert('Error', "Can't warn owner", () => {}, false, 'OK', 'alert');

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

    if (isBanned) return <div className="comment-section"><div className="banned-notice">You are banned from commenting.</div></div>;

    const rootComments = comments ? comments.filter(c => !c.parent_id).sort((a, b) => {
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        return new Date(a.created_at) - new Date(b.created_at);
    }) : [];

    return (
        <div className="comment-section" onClick={e => e.stopPropagation()}>
            <div className="comments-header"><h4>Comments ({comments?.length || 0})</h4></div>
            <div className="comments-list" ref={commentListRef}>
                {rootComments.length > 0 ? (
                    rootComments.map(c => (
                         <CommentItem 
                            key={c.id} 
                            comment={c} 
                            allComments={comments} 
                            user={user} 
                            isAdmin={isAdmin}
                            handleDelete={handleDelete}
                            handleBan={handleBan}
                            handleWarn={handleWarn}
                            handleReport={handleReport}
                            onReply={handleReply}
                            startEdit={startEdit}
                            editingId={editingId}
                            editValue={editValue}
                            setEditValue={setEditValue}
                            saveEdit={saveEdit}
                            setEditingId={setEditingId}
                            memeId={meme.id}
                            highlightedCommentId={highlightedCommentId}
                            highlightColor={highlightColor}
                        />
                    ))
                ) : <div className="no-comments">No comments yet. Be the first!</div>}
            </div>
            <form className="comment-form" onSubmit={handleSubmit}>
                <div className="comment-input-wrapper">
                    {suggestions.length > 0 && <div className="autocomplete-popup">{suggestions.map((u, i) => <div key={u} className={`suggestion-item ${i === selectedIndex ? 'selected' : ''}`} onClick={() => selectSuggestion(u)}>{u}</div>)}</div>}
                    {mediaFile && <div className="media-preview-bar"><div className="preview-chip"><span>Media attached</span><button type="button" className="preview-remove" onClick={() => setMediaFile(null)}>x</button></div></div>}
                    <div className="input-row">
                         <textarea ref={textareaRef} placeholder={isAdmin ? "Type... (/warn, /ban)" : "Write a comment..."} value={newComment} onChange={(e) => setNewComment(e.target.value)} rows="1" onKeyDown={handleKeyDown}/>
                        <div className="comment-tools"><button type="button" className="tool-btn" onClick={() => fileInputRef.current.click()}><i className="ri-attachment-2"></i></button><input type="file" hidden ref={fileInputRef} accept="image/*,video/*" onChange={handleFileSelect}/></div>
                    </div>
                </div>
                <button type="submit" className="send-btn" disabled={(!newComment.trim() && !mediaFile) || isUploading}>{isUploading ? '...' : <i className="ri-send-plane-fill"></i>}</button>
            </form>
            <style>{`
                .comment-footer { display: flex; align-items: center; justify-content: space-between; margin-top: 8px; padding-top: 8px; border-top: 1px solid rgba(255,255,255,0.05); }
                .comment-actions { display: flex; gap: 8px; }
                .action-pill { background: transparent; border: none; color: #666; font-size: 0.9rem; cursor: pointer; display: flex; align-items: center; gap: 4px; padding: 4px 8px; border-radius: 4px; transition: all 0.2s; }
                .action-pill:hover { background: rgba(255,255,255,0.05); color: #ccc; }
                .action-pill.active-like { color: var(--accent); }
                .action-pill.active-dislike { color: #ff4757; }
                .reply-btn { background: transparent; border: none; color: #666; font-size: 0.8rem; font-weight: 600; cursor: pointer; text-transform: uppercase; }
                .reply-btn:hover { color: white; }
                
                .reply-form { margin: 10px 0 10px 20px; display: flex; flex-direction: column; gap: 8px; animation: fadeIn 0.2s; background: rgba(255,255,255,0.03); padding: 10px; border-radius: 8px; border: 1px solid #333; }
                .reply-form-context { font-size: 0.8rem; color: #888; display: flex; align-items: center; gap: 6px; margin-bottom: 4px; padding-left: 4px; font-family: var(--font-mono); }
                .context-user { color: var(--accent); font-weight: 700; }
                .context-preview { font-style: italic; opacity: 0.8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 200px; }
                .reply-form input { background: #0a0a0a; border: 1px solid #333; padding: 10px; border-radius: 6px; color: white; outline: none; font-family: var(--font-mono); font-size: 0.9rem; }
                .reply-form input:focus { border-color: var(--accent); }
                .reply-actions { display: flex; gap: 8px; justify-content: flex-end; }
                .reply-actions button { padding: 6px 12px; border-radius: 4px; border: none; cursor: pointer; font-size: 0.8rem; font-weight: 700; }
                .reply-actions button:first-child { background: transparent; color: #888; }
                .reply-actions button:last-child { background: var(--accent); color: black; }
                
                .replies-section { margin-left: 20px; border-left: 2px solid #222; padding-left: 10px; margin-top: 10px; }
                
                /* Flatten deep threads to prevent squishing */
                .replies-section.flat-thread { 
                    margin-left: 0; 
                    border-left: none; 
                    padding-left: 0; 
                    /* Visual separation for flat threads */
                    margin-top: 10px;
                    position: relative;
                }
                /* Add a subtle connector line for clarity in flat mode */
                .replies-section.flat-thread::before {
                    content: '';
                    position: absolute;
                    top: 0; bottom: 0; left: -10px;
                    width: 2px;
                    background: rgba(255,255,255,0.05);
                }

                .reply-context-tag {
                    color: #888;
                    font-size: 0.85em;
                    font-weight: 400;
                    margin-left: 8px;
                    display: inline-flex;
                    align-items: center;
                    gap: 4px;
                    font-family: var(--font-mono);
                }
                .reply-context-tag i { color: #666; font-size: 1.1em; }

                .toggle-replies-btn { background: transparent; border: none; color: var(--accent); font-size: 0.8rem; font-weight: 700; cursor: pointer; display: flex; align-items: center; gap: 8px; padding: 6px 0; }
                .toggle-replies-btn .line { width: 20px; height: 1px; background: #333; }
                .toggle-replies-btn:hover { text-decoration: underline; }
                .toggle-replies-btn.hide { color: #666; margin-top: 10px; }

                .view-replies-inline { background: transparent; border: none; color: var(--accent); font-size: 0.8rem; font-weight: 700; cursor: pointer; padding: 0; font-family: var(--font-mono); display: flex; align-items: center; transition: opacity 0.2s; }
                .view-replies-inline:hover { opacity: 0.8; }
                
                .replies-list { display: flex; flex-direction: column; gap: 10px; animation: slideUp 0.2s ease; }
            `}</style>
        </div>
    );
}

