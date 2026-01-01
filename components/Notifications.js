window.Notifications = function({ onClose, onSelectMeme, showAlert, memes }) {
    const notifications = useNotifications();
    const user = useCurrentUser();

    const unreadCount = notifications ? notifications.filter(n => !n.read).length : 0;
    // useNotifications now returns sorted list
    const sortedNotifications = notifications;

    const updateReceipt = async (n, update) => {
        if (!user) return;
        if (n.receipt_id) {
            await room.collection('notification_receipt').update(n.receipt_id, update).catch(console.error);
        } else {
            await room.collection('notification_receipt').create({
                notification_id: n.id,
                username: user.username,
                read: update.read !== undefined ? update.read : false,
                deleted: update.deleted !== undefined ? update.deleted : false
            }).catch(console.error);
        }
    };

    const handleNotificationClick = async (n) => {
        if (!n.read) {
            updateReceipt(n, { read: true });
        }
        if (n.meme_id) {
            // 1. Check local cache (fastest)
            let memeRecord = memes ? memes.find(m => m.id === n.meme_id) : null;
            
            if (memeRecord) {
                if (onSelectMeme) {
                    onSelectMeme(memeRecord, n.comment_id, 'blue');
                    onClose();
                }
                return;
            }

            // 2. Fetch from network
            try {
                const memeRecords = await room.collection('meme').filter({ id: n.meme_id }).getList();
                memeRecord = memeRecords && memeRecords.length > 0 ? memeRecords[0] : null;

                if (memeRecord && onSelectMeme) {
                    onSelectMeme(memeRecord, n.comment_id, 'blue');
                    onClose();
                } else {
                    showAlert('Error', 'Content not found. It may have been deleted.', () => {}, false, 'OK', 'alert');
                }
            } catch (e) {
                console.error("Could not load meme from notification", e);
                showAlert('Error', 'Network error loading content.', () => {}, false, 'OK', 'alert');
            }
        } else {
            onClose();
        }
    };

    const markAllRead = async () => {
        const unread = notifications.filter(n => !n.read);
        for (let n of unread) {
            updateReceipt(n, { read: true });
        }
        window.playSound('click');
    };

    const clearAll = async () => {
        showAlert('Clear Notifications', 'Clear all notifications?', async () => {
            for (let n of notifications) {
                updateReceipt(n, { deleted: true });
            }
            window.playSound('click');
        }, true, 'Clear', 'confirm');
    };

    return (
        <div className="modal-overlay" onClick={onClose} style={{zIndex: 999999}}>
            <div className="modal-content notification-modal" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h3 className="modal-title">Notifications {unreadCount > 0 && <span className="notif-badge-inline">{unreadCount}</span>}</h3>
                    <div style={{display:'flex', gap:'10px'}}>
                        {unreadCount > 0 && <button className="mini-btn" onClick={markAllRead} title="Mark all read"><i className="ri-check-double-line"></i></button>}
                        <button className="mini-btn danger" onClick={clearAll} title="Clear all"><i className="ri-delete-bin-line"></i></button>
                        <button className="close-btn" onClick={onClose}><i className="ri-close-line"></i></button>
                    </div>
                </div>
                
                <div className="notifications-list">
                    {sortedNotifications.length === 0 ? (
                        <div className="empty-notif">
                            <i className="ri-notification-off-line"></i>
                            <p>No new notifications</p>
                        </div>
                    ) : (
                        sortedNotifications.map(n => {
                            const isAdminAction = n.source_username === 'minas_cool';
                            return (
                                <div key={n.id} className={`notif-item ${!n.read ? 'unread' : ''} ${isAdminAction ? 'admin-notif' : ''}`} onClick={() => handleNotificationClick(n)}>
                                    <div className="notif-avatar">
                                        <img src={`https://images.websim.com/avatar/${n.source_username}`} onError={(e) => e.target.src = 'https://images.websim.com/avatar/default'} />
                                        {isAdminAction && <div className="admin-avatar-badge"><i className="ri-vip-crown-fill"></i></div>}
                                    </div>
                                    <div className="notif-content">
                                        <div className="notif-text">
                                            <strong className={isAdminAction ? 'admin-name' : ''}>
                                                {n.source_username}
                                                {isAdminAction && <i className="ri-verified-badge-fill" style={{marginLeft:'4px', color:'var(--accent)', verticalAlign: 'text-bottom'}}></i>}
                                            </strong>
                                            {n.type === 'reply' && <span> replied to your comment</span>}
                                            {n.type === 'like_comment' && <span> liked your comment</span>}
                                            {n.type === 'dislike_comment' && <span> disliked your comment (lol)</span>}
                                        </div>
                                        <div className="notif-time">{window.timeAgo(n.created_at)}</div>
                                    </div>
                                    {!n.read && <div className="unread-dot"></div>}
                                </div>
                            );
                        })
                    )}
                </div>
            </div>
            <style>{`
                .notification-modal { height: 80vh; display: flex; flex-direction: column; max-width: 500px; padding: 0; overflow: hidden; }
                .notification-modal .modal-header { padding: 20px; border-bottom: 1px solid #222; margin: 0; background: #1a1a1a; }
                .notifications-list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; }
                .notif-item { padding: 15px 20px; border-bottom: 1px solid #222; display: flex; align-items: center; gap: 15px; cursor: pointer; transition: background 0.2s; position: relative; }
                .notif-item:hover { background: rgba(255,255,255,0.05); }
                .notif-item.unread { background: rgba(235, 255, 0, 0.05); }
                .notif-item.admin-notif { 
                    border-left: 3px solid var(--accent); 
                    background: linear-gradient(90deg, rgba(235, 255, 0, 0.1), transparent); 
                }
                .notif-avatar { position: relative; }
                .notif-avatar img { width: 40px; height: 40px; border-radius: 50%; object-fit: cover; border: 1px solid #333; }
                .admin-avatar-badge { 
                    position: absolute; bottom: -4px; right: -4px; 
                    background: var(--accent); color: black; 
                    border-radius: 50%; width: 18px; height: 18px; 
                    display: flex; align-items: center; justify-content: center; 
                    font-size: 11px; border: 2px solid #000; 
                    box-shadow: 0 0 5px rgba(235,255,0,0.5);
                    z-index: 2;
                }
                .notif-content { flex: 1; }
                .notif-text { font-size: 0.9rem; color: #ddd; margin-bottom: 4px; line-height: 1.3; }
                .notif-text strong { color: var(--accent); }
                .admin-name { 
                    color: var(--accent) !important; 
                    text-shadow: 0 0 10px rgba(235, 255, 0, 0.4); 
                    font-weight: 800;
                    letter-spacing: 0.02em;
                }
                .notif-time { font-size: 0.75rem; color: #666; font-family: var(--font-mono); }
                .unread-dot { width: 8px; height: 8px; background: var(--accent); border-radius: 50%; }
                .empty-notif { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; color: #444; gap: 10px; padding: 40px; }
                .empty-notif i { font-size: 3rem; }
                .notif-badge-inline { background: var(--accent); color: black; font-size: 0.7rem; padding: 2px 6px; border-radius: 4px; margin-left: 8px; vertical-align: middle; }
            `}</style>
        </div>
    );
}