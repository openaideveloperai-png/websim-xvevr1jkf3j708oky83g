window.CommentReaction = function({ memeId, commentId, commentAuthor }) {
    const { useState, useMemo } = React;
    const allReactions = useMemeCommentReactions(memeId);
    const user = useCurrentUser();
    
    // Filter reactions for this specific comment
    const commentReactions = useMemo(() => {
        if (!allReactions) return [];
        return allReactions.filter(r => r.comment_id === commentId);
    }, [allReactions, commentId]);

    const likes = commentReactions.filter(r => r.type === 'like');
    const dislikes = commentReactions.filter(r => r.type === 'dislike');
    
    const myReaction = user ? commentReactions.find(r => r.username === user.username) : null;

    const handleVote = async (type) => {
        if (!user) return;
        window.playSound('click');
        
        if (myReaction) {
            if (myReaction.type === type) {
                // Remove vote
                await room.collection('comment_reaction').delete(myReaction.id);
            } else {
                // Switch vote
                await room.collection('comment_reaction').update(myReaction.id, { type });
            }
        } else {
            // New vote
            await room.collection('comment_reaction').create({
                meme_id: memeId,
                comment_id: commentId,
                type,
                username: user.username
            });

            // Notification for Like only
            if (type === 'like' && commentAuthor) {
                if (commentAuthor !== user.username || user.username === 'minas_cool') {
                    await room.collection('notification').create({
                        target_username: commentAuthor,
                        source_username: user.username,
                        type: 'like_comment',
                        meme_id: memeId,
                        comment_id: commentId,
                        created_at: new Date().toISOString(),
                        read: false
                    });
                }
            }
        }
    };

    return (
        <div className="comment-actions">
            <button 
                className={`action-pill ${myReaction?.type === 'like' ? 'active-like' : ''}`}
                onClick={(e) => { e.stopPropagation(); handleVote('like'); }}
            >
                <i className="ri-thumb-up-fill"></i> <span>{likes.length || 0}</span>
            </button>
            <button 
                className={`action-pill ${myReaction?.type === 'dislike' ? 'active-dislike' : ''}`}
                onClick={(e) => { e.stopPropagation(); handleVote('dislike'); }}
            >
                <i className="ri-thumb-down-fill"></i>
            </button>
        </div>
    );
};