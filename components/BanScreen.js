window.BanScreen = function({ reason }) {
    return (
        <div className="ban-screen" style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'black', color: 'white', zIndex: 9999999,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            fontFamily: 'var(--font-display)', textAlign: 'center', padding: '20px',
            userSelect: 'none'
        }}>
            <div style={{
                position: 'relative',
                background: '#0a0a0a',
                border: '1px solid #222',
                padding: '40px',
                borderRadius: '0',
                maxWidth: '500px',
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                boxShadow: '0 0 100px rgba(255,0,0,0.1)'
            }}>
                <div style={{
                    position: 'absolute', top: 0, left: 0, right: 0, height: '4px',
                    background: 'repeating-linear-gradient(45deg, #ff0000, #ff0000 10px, #000 10px, #000 20px)'
                }}></div>
                
                <h1 style={{ 
                    fontSize: '4rem', 
                    margin: '20px 0 10px', 
                    textTransform: 'uppercase', 
                    fontWeight: 900, 
                    color: '#ff3333',
                    lineHeight: 1,
                    letterSpacing: '-0.05em'
                }}>BANNED</h1>
                
                <div style={{ width: '100%', height: '1px', background: '#333', margin: '20px 0' }}></div>

                <p style={{ 
                    fontSize: '1rem', 
                    color: '#888', 
                    margin: '0 0 30px', 
                    fontFamily: 'var(--font-mono)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.1em'
                }}>
                    User Access Terminated
                </p>

                <div style={{ 
                    background: '#111', 
                    borderLeft: '4px solid #ff3333',
                    padding: '20px', 
                    width: '100%',
                    textAlign: 'left'
                }}>
                    <span style={{ 
                        color: '#666', 
                        fontSize: '0.7rem', 
                        textTransform: 'uppercase', 
                        letterSpacing: '0.1em', 
                        display: 'block', 
                        marginBottom: '8px',
                        fontFamily: 'var(--font-mono)',
                        fontWeight: 700
                    }}>REASON FOR TERMINATION</span>
                    <span style={{ 
                        color: 'white', 
                        fontSize: '1.1rem', 
                        fontFamily: 'var(--font-mono)',
                        lineHeight: 1.4
                    }}>
                        {reason || "Violation of Protocols"}
                    </span>
                </div>
            </div>
            
            <style>{`
                body { background: black !important; overflow: hidden !important; }
                #root > *:not(.ban-screen) { display: none !important; }
            `}</style>
        </div>
    );
}