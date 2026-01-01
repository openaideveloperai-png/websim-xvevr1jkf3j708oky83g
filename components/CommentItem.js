window.CommentItem = function({ 
    comment, 
    allComments, 
    user, 
    isAdmin, 
    handleDelete, 
    handleBan,
    handleWarn,
    handleReport,
    onReply,
    startEdit,
    editingId,
    editValue,
    setEditValue,
    saveEdit,
    setEditingId,
    memeId,
    highlightedCommentId,
    highlightColor,
    depth = 0
}) {
    const { useState, useEffect } = React;
    const [showReplyInput, setShowReplyInput] = useState(false);
    const [replyText, setReplyText] = useState('');
    const [areRepliesVisible, setAreRepliesVisible] = useState(false);
    
    const replies = allComments.filter(c => c.parent_id === comment.id).sort((a,b) => new Date(a.created_at) - new Date(b.created_at));
    const hasReplies = replies.length > 0;
    
    const isMyComment = user && user.username === comment.username;
    const canModerate = isAdmin || isMyComment;

    // Fixed: Indentation cap set to 1 to flatten threads early and prevent squishing
    const INDENT_CAP = 1; 
    const isMaxDepth = depth >= INDENT_CAP;

    // Auto-expand deep threads to avoid "popping a show replies button"
    useEffect(() => {
        if (hasReplies && isMaxDepth) {
            setAreRepliesVisible(true);
        }
    }, [hasReplies, isMaxDepth]);

    // Recursively count all descendants
    const getDescendantCount = (id) => {
        const children = allComments.filter(c => c.parent_id === id);
        let count = children.length;
        children.forEach(child => count += getDescendantCount(child.id));
        return count;
    };

    const descendantCount = React.useMemo(() => getDescendantCount(comment.id), [comment.id, allComments]);

    // Find parent info for context
    const parentContext = React.useMemo(() => {
        if (!comment.parent_id || !allComments) return null;
        const p = allComments.find(c => c.id === comment.parent_id);
        if (!p) return { username: 'deleted', text: '[deleted]', id: null };
        
        let text = p.text || (p.media_url ? '[Media]' : '');
        // Truncate slightly longer for better context
        if (text.length > 80) text = text.substring(0, 80) + '...';
        
        return { username: p.username, text, id: p.id };
    }, [comment.parent_id, allComments]);

    // Check if this comment or its replies are highlighted
    const isHighlighted = highlightedCommentId === comment.id;
    
    // Deep linking and expansion logic
    useEffect(() => {
        if (!highlightedCommentId || !allComments) return;
        
        const checkShouldExpand = () => {
            // 1. Am I the direct parent?
            if (hasReplies && replies.some(r => r.id === highlightedCommentId)) return true;
            
            // 2. Am I an ancestor? (Recursive check down my tree)
            // This is expensive but necessary for deep linking
            const isDescendant = (parentId) => {
                const children = allComments.filter(c => c.parent_id === parentId);
                for (let child of children) {
                    if (child.id === highlightedCommentId) return true;
                    if (isDescendant(child.id)) return true;
                }
                return false;
            };

            if (hasReplies && isDescendant(comment.id)) return true;
            
            return false;
        };

        if (checkShouldExpand()) {
            setAreRepliesVisible(true);
        }
    }, [highlightedCommentId, allComments, comment.id, hasReplies, replies]);

    // Scrolling logic
    useEffect(() => {
        if (!highlightedCommentId) return;

        // If I am the highlighted comment, OR I am a visible reply container
        const shouldScroll = highlightedCommentId === comment.id || (areRepliesVisible && hasReplies);
        
        if (shouldScroll) {
            const attemptScroll = (retries = 0) => {
                if (retries > 10) return;
                
                const el = document.getElementById(`comment-${highlightedCommentId}`);
                // Only scroll if element exists and is visible (offsetParent check)
                if (el && el.offsetParent !== null) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    const cls = highlightColor === 'blue' ? 'highlight-blue' : 'highlight-pulse';
                    el.classList.add(cls);
                    setTimeout(() => el.classList.remove(cls), 4000);
                } else {
                    setTimeout(() => attemptScroll(retries + 1), 200);
                }
            };
            
            // Slightly longer initial delay to ensure expansion renders
            setTimeout(() => attemptScroll(), 300);
        }
    }, [highlightedCommentId, areRepliesVisible, hasReplies, comment.id]);

    const handleMediaDownload = async (e) => {
        e.stopPropagation();
        // XSS PREVALENCE CHECK: Validate URL before any action
        if (!window.isSafeUrl(comment.media_url)) {
            console.warn("Blocked potentially unsafe URL");
            return;
        }

        try {
            const response = await fetch(comment.media_url);
            const blob = await response.blob();
            const blobUrl = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = blobUrl;
            let ext = 'png';
            if (comment.media_type) {
                if (comment.media_type.includes('video')) ext = 'mp4';
                else if (comment.media_type.includes('jpeg') || comment.media_type.includes('jpg')) ext = 'jpg';
                else if (comment.media_type.includes('gif')) ext = 'gif';
                else if (comment.media_type.includes('webp')) ext = 'webp';
            }
            link.download = `comment_media_${comment.id}.${ext}`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(blobUrl);
        } catch (err) {
            if (window.isSafeUrl(comment.media_url)) {
                window.open(comment.media_url, '_blank');
            }
        }
    };

    const handlePin = async () => {
        try {
            await room.collection('comment').update(comment.id, { pinned: !comment.pinned });
            window.playSound('click');
        } catch (e) {
            console.error("Failed to pin", e);
        }
    };

    const submitReply = async (e) => {
        e.preventDefault();
        if (!replyText.trim()) return;
        
        await onReply(comment.id, replyText);
        setReplyText('');
        setShowReplyInput(false);
        setAreRepliesVisible(true); // Auto show replies
    };

    const scrollToParent = (e) => {
        e.stopPropagation();
        if(parentContext && parentContext.id) {
             const el = document.getElementById(`comment-${parentContext.id}`);
             if(el) {
                 el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                 el.querySelector('.comment-bubble').classList.add('highlight-pulse');
                 setTimeout(() => el.querySelector('.comment-bubble').classList.remove('highlight-pulse'), 1000);
             }
        }
    }

    return (
        <div id={`comment-${comment.id}`} className={`comment-container ${comment.parent_id ? 'is-reply' : ''}`}>
             <div className={`comment-bubble ${comment.username === 'minas_cool' ? 'admin-comment' : ''} ${comment.pinned ? 'pinned-comment' : ''} ${comment.flagged ? 'flagged' : ''}`}>
                <div className="comment-meta">
                    <img src={`https://images.websim.com/avatar/${comment.username}`} className="comment-avatar" onError={(e) => e.target.src = 'https://images.websim.com/avatar/default'}/>
                    <span className="comment-user">
                        {comment.username}
                        {comment.username === 'minas_cool' && <i className="ri-verified-badge-fill admin-badge"></i>}
                        {comment.pinned && <i className="ri-pushpin-fill" style={{color: 'var(--accent)', marginLeft: '4px', fontSize: '0.9em'}} title="Pinned"></i>}
                        {isMaxDepth && parentContext && (
                            <span className="reply-context-tag" title={parentContext.text}>
                                <i className="ri-share-forward-fill"></i> {parentContext.username}: "{parentContext.text}"
                            </span>
                        )}
                    </span>
                    {comment.flagged && <span className="flagged-badge"><i className="ri-flag-fill"></i> FLAGGED</span>}
                    <span className="comment-time">{window.timeAgo(comment.created_at)}</span>
                    {comment.edited && <span className="edited-badge">(edited)</span>}
                    <div className="comment-controls">
                        {isAdmin && <button className={`mini-btn ${comment.pinned ? 'active' : ''}`} onClick={handlePin} title={comment.pinned ? "Unpin" : "Pin"}><i className={comment.pinned ? "ri-pushpin-fill" : "ri-pushpin-line"}></i></button>}
                        {isMyComment && !editingId && <button className="mini-btn" onClick={() => startEdit(comment)} title="Edit"><i className="ri-pencil-line"></i></button>}
                        {canModerate && <button className="mini-btn danger" onClick={() => handleDelete(comment.id)} title="Delete"><i className="ri-delete-bin-line"></i></button>}
                        {!isMyComment && !isAdmin && <button className="mini-btn danger" onClick={() => handleReport(comment.id)} title="Report"><i className="ri-flag-fill"></i></button>}
                        {isAdmin && comment.username !== 'minas_cool' && (
                            <>
                                <button className="mini-btn warning" onClick={() => handleWarn(comment.username)} title="Warn User" style={{color: '#ff9900'}}><i className="ri-alert-fill"></i></button>
                                <button className="mini-btn danger" onClick={() => handleBan(comment.username)} title="Ban User"><i className="ri-skull-line"></i></button>
                            </>
                        )}
                    </div>
                </div>
                
                {editingId === comment.id ? (
                    <div className="edit-form">
                        <textarea className="edit-input" value={editValue} onChange={e => setEditValue(e.target.value)} rows="2"/>
                        <div className="edit-actions"><button className="edit-btn cancel" onClick={() => setEditingId(null)}>Cancel</button><button className="edit-btn save" onClick={saveEdit}>Save</button></div>
                    </div>
                ) : (
                    <>
                        {/* Explicit Context Block for all replies to aid reading flow */}
                        {depth > 0 && parentContext && (
                            <div className="reply-context-block" onClick={scrollToParent} title="Scroll to parent">
                                <i className="ri-share-forward-fill"></i>
                                <span className="reply-context-user">@{parentContext.username}:</span>
                                <span>"{parentContext.text}"</span>
                            </div>
                        )}

                        <CommentText text={comment.text} />
                        {comment.media_url && window.isSafeUrl(comment.media_url) && (
                            <div className="comment-media" style={{position: 'relative'}}>
                                {comment.media_type && comment.media_type.startsWith('video/') ? 
                                    <video src={comment.media_url} controls loop playsInline /> : 
                                    <img src={comment.media_url} loading="lazy" onClick={() => window.isSafeUrl(comment.media_url) && window.open(comment.media_url, '_blank')} />
                                }
                                <button className="comment-download-btn" onClick={handleMediaDownload} title="Download">
                                    <i className="ri-download-line"></i>
                                </button>
                            </div>
                        )}
                    </>
                )}
                
                <div className="comment-footer">
                    <CommentReaction memeId={memeId} commentId={comment.id} commentAuthor={comment.username} />
                    <div style={{display: 'flex', alignItems: 'center', gap: '16px'}}>
                        {hasReplies && !areRepliesVisible && (
                            <button className="view-replies-inline" onClick={() => setAreRepliesVisible(true)}>
                                <span style={{marginRight: '6px', opacity: 0.5}}>—</span> View {descendantCount} {descendantCount === 1 ? 'reply' : 'replies'}
                            </button>
                        )}
                        <button className="reply-btn" onClick={() => setShowReplyInput(!showReplyInput)}>Reply</button>
                    </div>
                </div>
            </div>

            {showReplyInput && (
                <form className="reply-form" onSubmit={submitReply}>
                    <div className="reply-form-context">
                        <i className="ri-corner-down-right-line"></i>
                        <span className="context-user">Replying to @{comment.username}:</span>
                        <span className="context-preview">"{comment.text ? (comment.text.length > 50 ? comment.text.substring(0, 50) + '...' : comment.text) : '[Media]'}"</span>
                    </div>
                    <input 
                        type="text" 
                        placeholder="Write a reply..." 
                        value={replyText} 
                        onChange={(e) => setReplyText(e.target.value)} 
                        autoFocus
                    />
                    <div className="reply-actions">
                         <button type="button" onClick={() => setShowReplyInput(false)}>Cancel</button>
                         <button type="submit" disabled={!replyText.trim()}>Reply</button>
                    </div>
                </form>
            )}

            {hasReplies && areRepliesVisible && (
                <div className={`replies-section ${isMaxDepth ? 'flat-thread' : ''}`}>
                    <div className="replies-list">
                        {replies.map(reply => (
                            <CommentItem 
                                key={reply.id} 
                                comment={reply} 
                                allComments={allComments}
                                user={user}
                                isAdmin={isAdmin}
                                handleDelete={handleDelete}
                                handleBan={handleBan}
                                handleWarn={handleWarn}
                                handleReport={handleReport}
                                onReply={onReply}
                                startEdit={startEdit}
                                editingId={editingId}
                                editValue={editValue}
                                setEditValue={setEditValue}
                                saveEdit={saveEdit}
                                setEditingId={setEditingId}
                                memeId={memeId}
                                highlightedCommentId={highlightedCommentId}
                                highlightColor={highlightColor}
                                depth={depth + 1}
                            />
                        ))}
                        {/* Hide button only shown if NOT max depth auto-expand mode */}
                        {!isMaxDepth && (
                            <button className="toggle-replies-btn hide" onClick={() => setAreRepliesVisible(false)}>
                                <div className="line-up"></div>
                                <span>Hide replies</span>
                            </button>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};