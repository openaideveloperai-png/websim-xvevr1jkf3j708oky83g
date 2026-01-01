window.CommunityFavorites = function({ trending, onSelect }) {
    return (
        <div className="favorites-container">
            <div className="favorites-header-wrapper" style={{textAlign: 'center', marginBottom: '60px'}}>
                <h2 className="favorites-title" style={{marginBottom: '20px'}}>
                    <span>LEADERBOARD</span>
                    COMMUNITY FAVORITES
                </h2>
                <div style={{display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'rgba(235, 255, 0, 0.1)', padding: '8px 16px', borderRadius: '20px', border: '1px solid rgba(235, 255, 0, 0.3)'}}>
                    <span className="live-dot"></span>
                    <span style={{fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--accent)', fontWeight: 'bold'}}>LIVE UPDATING</span>
                </div>
            </div>

            <div className="favorites-grid">
                {(!trending || trending.length === 0) && (
                    <div className="empty-favs" style={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
                        <i className="ri-fire-line" style={{fontSize: '3rem', display:'block', marginBottom:'10px', color:'var(--accent)'}}></i>
                        <h3 style={{color: 'white', marginBottom: '10px'}}>NO TRENDING CONTENT</h3>
                        <p>Content needs a score > 0 to appear here.</p>
                    </div>
                )}
                {trending.map((meme, index) => {
                    const rank = index + 1;
                    let rankClass = 'rank-other';
                    if (rank === 1) rankClass = 'rank-gold';
                    if (rank === 2) rankClass = 'rank-silver';
                    if (rank === 3) rankClass = 'rank-bronze';

                    const isVideo = meme.type && (meme.type.startsWith('video/') || meme.type === 'image/gif');

                    return (
                        <div key={meme.id} className={`fav-card ${rankClass}`} onClick={() => onSelect(meme.id)}>
                            <div className="plaque">
                                <div className="rank-badge">#{rank}</div>
                                <div className="plaque-media">
                                    {isVideo ? (
                                        <video src={meme.url} muted loop autoPlay playsInline />
                                    ) : (
                                        <img src={meme.url} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
                                    )}
                                    <div className="plaque-info">
                                        <h3>{meme.name || 'Untitled'}</h3>
                                        <div className="plaque-stats">
                                            <span className="heat-score"><i className="ri-fire-fill"></i> {meme.score || 0} SCORE</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            <div className="scoring-legend">
                <div className="legend-title">SCORING SYSTEM</div>
                <div className="legend-items">
                    <div className="legend-item"><i className="ri-fire-fill"></i> <span>Like (+10)</span></div>
                    <div className="legend-item"><i className="ri-chat-3-fill"></i> <span>Comment (+5)</span></div>
                    <div className="legend-item"><i className="ri-eye-fill"></i> <span>View (+1)</span></div>
                    <div className="legend-item"><i className="ri-emotion-happy-fill"></i> <span>Reaction (+2)</span></div>
                </div>
            </div>

            <style>{`
                .live-dot { width: 8px; height: 8px; background: var(--accent); border-radius: 50%; box-shadow: 0 0 10px var(--accent); animation: pulseDot 1s infinite; }
                @keyframes pulseDot { 0% { opacity: 0.5; transform: scale(0.8); } 50% { opacity: 1; transform: scale(1.2); } 100% { opacity: 0.5; transform: scale(0.8); } }
                
                .scoring-legend { margin-top: 60px; padding: 30px; background: #111; border-top: 1px solid #222; width: 100%; display: flex; flex-direction: column; align-items: center; }
                .legend-title { font-family: var(--font-display); color: #666; font-weight: 700; margin-bottom: 20px; letter-spacing: 0.1em; }
                .legend-items { display: flex; gap: 30px; flex-wrap: wrap; justify-content: center; }
                .legend-item { display: flex; align-items: center; gap: 8px; color: #ccc; font-family: var(--font-mono); font-size: 0.9rem; }
                .legend-item i { color: var(--accent); }
            `}</style>
        </div>
    );
}