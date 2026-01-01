window.ReactionBar = function({ meme }) {
    const { useState, useEffect, useMemo } = React;
    const reactions = useReactions(meme.id);
    const user = useCurrentUser();
    const [isSubmitting, setIsSubmitting] = useState(false);
    
    // optimisticReaction: null (no override), 'deleted' (optimistically deleted), or reaction object
    const [optimisticReaction, setOptimisticReaction] = useState(null);

    const REACTION_TYPES = ['🔥', '💀', '🤡', '😭', '🗿'];

    // Cleanup duplicates on load
    useEffect(() => {
        if (!user || !reactions) return;
        const myReactions = reactions.filter(r => r.username === user.username);
        if (myReactions.length > 1) {
            // Keep the latest one, delete others
            const sorted = [...myReactions].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
            const toDelete = sorted.slice(1);
            toDelete.forEach(r => room.collection('reaction').delete(r.id).catch(console.error));
        }
    }, [reactions, user]);

    // Reset optimistic state when server catches up
    useEffect(() => {
        if (!user || !reactions) return;
        const serverReaction = reactions.find(r => r.username === user.username);
        
        if (optimisticReaction === 'deleted') {
            if (!serverReaction) setOptimisticReaction(null);
        } else if (optimisticReaction && optimisticReaction.id) {
            // Check if server has this ID or if server has a reaction with same type
            // If server has updated to what we want, clear optimistic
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

    const handleReact = async (type) => {
        if (!user) return;
        setIsSubmitting(true);
        playSound('click');

        // Capture logic state
        const current = myReaction;

        try {
            if (current) {
                if (current.type === type) {
                    // Toggle Off (Unlike)
                    setOptimisticReaction('deleted');
                    if (current.id && !current.isOptimistic) {
                        room.collection('reaction').delete(current.id).catch(console.error);
                    }
                } else {
                    // Change Reaction
                    const updated = { ...current, type, isOptimistic: true };
                    setOptimisticReaction(updated);
                    if (current.id && !current.isOptimistic) {
                        room.collection('reaction').update(current.id, { type }).catch(console.error);
                    }
                }
            } else {
                // New Reaction
                const tempId = 'temp_' + Date.now();
                setOptimisticReaction({ id: tempId, meme_id: meme.id, type, username: user.username, isOptimistic: true });
                room.collection('reaction').create({ meme_id: meme.id, type }).then(res => {
                    setOptimisticReaction(prev => {
                        if (prev === 'deleted') return 'deleted';
                        if (prev && prev.id === tempId) return { ...res, isOptimistic: true };
                        return prev;
                    });
                }).catch(console.error);
                playSound('success');
            }
        } catch (e) {
            console.error("Reaction Action Failed", e);
        } finally {
            setIsSubmitting(false);
        }
    };

    // Calculate Counts
    const counts = useMemo(() => {
        const c = {};
        REACTION_TYPES.forEach(t => c[t] = 0);
        
        if (!reactions) return c;

        // Base counts from server, excluding current user to avoid double counting if we rely on optimistic
        reactions.forEach(r => {
            if (user && r.username === user.username) return; // Exclude self from base
            if (c[r.type] !== undefined) c[r.type]++;
        });

        // Add self effective reaction
        if (myReaction && c[myReaction.type] !== undefined) {
            c[myReaction.type]++;
        }
        
        return c;
    }, [reactions, myReaction, user]);

    return (
        <div className="reaction-bar" onClick={e => e.stopPropagation()}>
            {REACTION_TYPES.map(type => (
                <button 
                    key={type} 
                    className={`reaction-btn ${myReaction?.type === type ? 'active' : ''}`} 
                    onClick={() => handleReact(type)}
                >
                    <span>{type}</span><span style={{fontSize: '0.8em', opacity: 0.8}}>{counts[type] || 0}</span>
                </button>
            ))}
        </div>
    );
}

