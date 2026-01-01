window.ReelReactionButton = function({ meme }) {
    const { useState, useEffect } = React;
    const reactions = useReactions(meme.id);
    const user = useCurrentUser();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [optimisticReaction, setOptimisticReaction] = useState(null);

    // Sync optimistic state cleanup
    useEffect(() => {
        if (!user || !reactions) return;
        const serverReaction = reactions.find(r => r.username === user.username);
        if (optimisticReaction === 'deleted') {
            if (!serverReaction) setOptimisticReaction(null);
        } else if (optimisticReaction && optimisticReaction.id) {
            if (serverReaction && serverReaction.type === optimisticReaction.type) {
                setOptimisticReaction(null);
            }
        }
    }, [reactions, user, optimisticReaction]);

    const getEffectiveReaction = () => {
        if (!user) return null;
        if (optimisticReaction === 'deleted') return null;
        if (optimisticReaction) return optimisticReaction;
        return reactions?.find(r => r.username === user.username);
    };

    const myReaction = getEffectiveReaction();
    const isLiked = myReaction && myReaction.type === '🔥';

    // Total count logic
    const displayCount = React.useMemo(() => {
        if (!reactions) return 0;
        let count = reactions.filter(r => r.username !== user?.username).length; // Count others
        if (myReaction) count++; // Add self if reacted
        return count;
    }, [reactions, myReaction, user]);

    const handleLike = async (e) => {
        e.stopPropagation();
        if (!user) return;
        
        setIsSubmitting(true);
        playSound('click');

        const current = myReaction;

        try {
            if (current) {
                if (current.type === '🔥') {
                    // Unlike
                    setOptimisticReaction('deleted');
                    // We only attempt server delete if we have a real ID
                    if (current.id && !current.isOptimistic) {
                        room.collection('reaction').delete(current.id).catch(console.error);
                    }
                } else {
                    // Switch to Fire
                    const updated = { ...current, type: '🔥', isOptimistic: true };
                    setOptimisticReaction(updated);
                    if (current.id && !current.isOptimistic) {
                        room.collection('reaction').update(current.id, { type: '🔥' }).catch(console.error);
                    }
                    playSound('success');
                }
            } else {
                // New Like
                const tempId = 'temp_' + Date.now();
                setOptimisticReaction({ id: tempId, meme_id: meme.id, type: '🔥', username: user.username, isOptimistic: true });
                // Fire and forget-ish, updating optimistic ID when done
                room.collection('reaction').create({ meme_id: meme.id, type: '🔥' }).then(res => {
                    // Update the optimistic entry with real ID if it hasn't been deleted in the meantime
                    setOptimisticReaction(prev => {
                        if (prev === 'deleted') return 'deleted'; // User unliked while we were creating
                        if (prev && prev.id === tempId) return { ...res, isOptimistic: true };
                        return prev;
                    });
                }).catch(e => {
                    console.error("Like create failed", e);
                    setOptimisticReaction(null);
                });
                playSound('success');
            }
        } catch (e) {
            console.error("Like logic failed", e);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <button 
            className={`reel-btn ${isLiked ? 'active' : ''}`} 
            onClick={handleLike}
        >
            <i className="ri-fire-fill"></i>
            <span>{displayCount}</span>
        </button>
    );
}