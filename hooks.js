window.useIsMobile = function() {
    const { useState, useEffect } = React;
    const [isMobile, setIsMobile] = useState(window.innerWidth <= 900);
    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth <= 900);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);
    return isMobile;
}

window.useCurrentUser = function() {
    const { useState, useEffect } = React;
    const [user, setUser] = useState(null);
    useEffect(() => {
        window.websim.getCurrentUser().then(setUser);
    }, []);
    return user;
}

window.useMemes = function() {
    const { useSyncExternalStore } = React;
    return useSyncExternalStore(
        room.collection('meme').subscribe,
        room.collection('meme').getList
    );
}

window.useComments = function(memeId) {
    const { useState, useEffect } = React;
    const [comments, setComments] = useState([]);
    useEffect(() => {
        if (!memeId) return;
        const collection = room.collection('comment').filter({ meme_id: memeId });
        const unsubscribe = collection.subscribe(setComments);
        return () => unsubscribe();
    }, [memeId]);
    return comments;
}

window.useReactions = function(memeId) {
    const { useState, useEffect } = React;
    const [reactions, setReactions] = useState(null);
    useEffect(() => {
        if (!memeId) {
            setReactions([]);
            return;
        }
        const collection = room.collection('reaction').filter({ meme_id: memeId });
        return collection.subscribe(setReactions);
    }, [memeId]);
    return reactions;
}

window.useUserWarnings = function() {
    const { useState, useEffect, useMemo } = React;
    const user = useCurrentUser();
    const [warnings, setWarnings] = useState([]);
    const [receipts, setReceipts] = useState([]);

    useEffect(() => {
        if (!user) { setWarnings([]); return; }
        // Get all warnings for this user
        const col = room.collection('user_warning').filter({ target_username: user.username });
        return col.subscribe(setWarnings);
    }, [user]);

    useEffect(() => {
        if (!user) { setReceipts([]); return; }
        // Get all receipts created by this user
        const col = room.collection('warning_receipt').filter({ username: user.username });
        return col.subscribe(setReceipts);
    }, [user]);

    return useMemo(() => {
        if (!warnings) return [];
        const receiptMap = new Set(receipts ? receipts.map(r => r.warning_id) : []);
        // Only show warnings that don't have a receipt
        return warnings
            .filter(w => !receiptMap.has(w.id))
            .sort((a,b) => new Date(b.created_at) - new Date(a.created_at));
    }, [warnings, receipts]);
}

window.useBannedUsers = function() {
    const { useState, useEffect } = React;
    const [users, setUsers] = useState([]);
    
    useEffect(() => {
        const col = room.collection('banned_user');
        
        const update = (list) => {
             // Ensure we always have an array and force a new reference to trigger updates
             if (Array.isArray(list)) setUsers([...list]);
             else setUsers([]);
        };

        // Initial fetch
        update(col.getList());

        // Subscribe to real-time updates
        const unsubscribe = col.subscribe(update);
        
        // Polling backup to ensure eventual consistency
        const interval = setInterval(() => update(col.getList()), 2000);
        
        return () => { unsubscribe(); clearInterval(interval); };
    }, []);
    
    return users;
}

window.useVisitors = function() {
    const { useSyncExternalStore } = React;
    return useSyncExternalStore(
        room.collection('visitor').subscribe,
        room.collection('visitor').getList
    );
}

window.useOnScreen = function(ref, rootMargin = '0px') {
    const { useState, useEffect } = React;
    const [isIntersecting, setIntersecting] = useState(false);
    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => setIntersecting(entry.isIntersecting),
            { rootMargin }
        );
        if (ref.current) observer.observe(ref.current);
        return () => observer.disconnect();
    }, [ref, rootMargin]);
    return isIntersecting;
}

window.useNotifications = function() {
    const { useState, useEffect, useMemo } = React;
    const user = useCurrentUser();
    const [rawNotifications, setRawNotifications] = useState([]);
    const [receipts, setReceipts] = useState([]);
    
    useEffect(() => {
        if (!user) { setRawNotifications([]); return; }
        const col = room.collection('notification').filter({ target_username: user.username });
        return col.subscribe(setRawNotifications);
    }, [user]);

    useEffect(() => {
        if (!user) { setReceipts([]); return; }
        const col = room.collection('notification_receipt').filter({ username: user.username });
        return col.subscribe(setReceipts);
    }, [user]);
    
    return useMemo(() => {
        if (!rawNotifications) return [];
        const receiptMap = new Map();
        if (receipts) receipts.forEach(r => receiptMap.set(r.notification_id, r));
        
        return rawNotifications
            .filter(n => {
                const r = receiptMap.get(n.id);
                return !(r && r.deleted);
            })
            .map(n => {
                const r = receiptMap.get(n.id);
                return { 
                    ...n, 
                    read: r ? r.read : false,
                    receipt_id: r ? r.id : null
                };
            })
            .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }, [rawNotifications, receipts]);
};

window.useMemeCommentReactions = function(memeId) {
    const { useState, useEffect } = React;
    const [reactions, setReactions] = useState([]);
    
    useEffect(() => {
        if (!memeId) return;
        const col = room.collection('comment_reaction').filter({ meme_id: memeId });
        return col.subscribe(setReactions);
    }, [memeId]);
    
    return reactions;
};

window.useViewCount = function(memeId) {
    const { useState, useEffect } = React;
    const [count, setCount] = useState(0);
    useEffect(() => {
        if (!memeId) return;
        const col = room.collection('view').filter({ meme_id: memeId });
        // Use subscribe to get real-time count
        return col.subscribe(list => setCount(list ? list.length : 0));
    }, [memeId]);
    return count;
}

window.useMemeStats = function(memes) {
    const { useState, useEffect } = React;
    const [stats, setStats] = useState({});
    const [trending, setTrending] = useState([]);

    useEffect(() => {
        let isMounted = true;
        
        const fetchData = async () => {
            try {
                const [views, reactions, comments] = await Promise.all([
                    room.collection('view').getList(),
                    room.collection('reaction').getList(),
                    room.collection('comment').getList()
                ]);
                
                if (!isMounted) return;

                const newStats = {};
                
                const initStat = (id) => {
                    if (!newStats[id]) newStats[id] = { views: 0, likes: 0, comments: 0, score: 0 };
                };

                // 1 View = 1 Point
                if (views) views.forEach(v => {
                    initStat(v.meme_id);
                    newStats[v.meme_id].views++;
                    newStats[v.meme_id].score += 1;
                });

                // Fire = 10 pts, Other = 2 pts
                if (reactions) reactions.forEach(r => {
                    initStat(r.meme_id);
                    if (r.type === '🔥') {
                        newStats[r.meme_id].likes++;
                        newStats[r.meme_id].score += 10;
                    } else {
                        newStats[r.meme_id].score += 2;
                    }
                });

                // Comment = 5 pts (Unique users only to prevent spam)
                const uniqueCommenters = new Set();
                if (comments) comments.forEach(c => {
                    initStat(c.meme_id);
                    newStats[c.meme_id].comments++;
                    
                    const key = `${c.meme_id}_${c.username}`;
                    if (!uniqueCommenters.has(key)) {
                        newStats[c.meme_id].score += 5;
                        uniqueCommenters.add(key);
                    }
                });

                setStats(newStats);

                if (memes && memes.length > 0) {
                    const scored = memes.map(m => ({
                        ...m,
                        ... (newStats[m.id] || { views: 0, likes: 0, comments: 0, score: 0 })
                    }));
                    
                    const sorted = scored
                        .filter(m => m.score > 0)
                        .sort((a, b) => b.score - a.score || new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                        .slice(0, 5);
                    
                    setTrending(sorted);
                }
            } catch(e) { console.error("Stats Error:", e); }
        };

        fetchData();
        const interval = setInterval(fetchData, 5000);
        return () => { isMounted = false; clearInterval(interval); };
    }, [memes]);

    return { stats, trending };
};

