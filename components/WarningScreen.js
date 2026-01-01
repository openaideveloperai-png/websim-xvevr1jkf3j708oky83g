window.WarningScreen = function({ warning, onAcknowledge }) {
    const { useState, useEffect } = React;
    const [timer, setTimer] = useState(10);

    useEffect(() => {
        if (timer > 0) {
            const t = setTimeout(() => setTimer(timer - 1), 1000);
            return () => clearTimeout(t);
        }
    }, [timer]);

    return (
        <div className="warning-screen" style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'rgba(10, 5, 0, 0.98)', color: 'white', zIndex: 9999999,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            fontFamily: 'var(--font-display)', textAlign: 'center', padding: '20px',
            userSelect: 'none', backdropFilter: 'blur(10px)'
        }}>
            <div style={{
                background: '#141008',
                border: '1px solid #ff9900',
                padding: '40px',
                maxWidth: '500px',
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                boxShadow: '0 0 100px rgba(255, 153, 0, 0.15)',
                position: 'relative'
            }}>
                <div style={{
                    position: 'absolute', top: 0, left: 0, right: 0, height: '4px',
                    background: 'repeating-linear-gradient(45deg, #ff9900, #ff9900 10px, #000 10px, #000 20px)'
                }}></div>

                <i className="ri-alert-fill" style={{ fontSize: '4rem', color: '#ff9900', marginBottom: '20px' }}></i>
                
                <h1 style={{ 
                    fontSize: '2.5rem', 
                    margin: '0 0 15px', 
                    textTransform: 'uppercase', 
                    fontWeight: 900, 
                    color: '#ff9900',
                    letterSpacing: '-0.02em'
                }}>OFFICIAL WARNING</h1>

                <p style={{ 
                    fontSize: '1rem', 
                    color: '#ccc', 
                    margin: '0 0 30px', 
                    fontFamily: 'var(--font-mono)',
                    lineHeight: 1.5
                }}>
                    You have received a warning from the administration.
                </p>

                <div style={{ 
                    background: 'rgba(255, 153, 0, 0.05)', 
                    borderLeft: '4px solid #ff9900',
                    padding: '20px', 
                    width: '100%',
                    textAlign: 'left',
                    marginBottom: '30px'
                }}>
                    <span style={{ 
                        color: '#ff9900', 
                        fontSize: '0.75rem', 
                        textTransform: 'uppercase', 
                        letterSpacing: '0.1em', 
                        display: 'block', 
                        marginBottom: '8px',
                        fontWeight: 700,
                        fontFamily: 'var(--font-mono)'
                    }}>REASON ISSUED</span>
                    <span style={{ 
                        color: 'white', 
                        fontSize: '1.1rem', 
                        lineHeight: 1.4,
                        display: 'block'
                    }}>
                        {warning.reason || "Violation of community guidelines."}
                    </span>
                </div>

                <button 
                    onClick={onAcknowledge}
                    disabled={timer > 0}
                    style={{
                        background: timer > 0 ? '#333' : '#ff9900',
                        color: timer > 0 ? '#666' : 'black',
                        border: 'none',
                        padding: '16px 30px',
                        fontSize: '1rem',
                        fontWeight: 'bold',
                        fontFamily: 'var(--font-mono)',
                        cursor: timer > 0 ? 'not-allowed' : 'pointer',
                        textTransform: 'uppercase',
                        borderRadius: '4px',
                        width: '100%',
                        transition: 'all 0.2s',
                        opacity: timer > 0 ? 0.7 : 1
                    }}
                >
                    {timer > 0 ? `Please Wait (${timer}s)` : "I Understand & Agree"}
                </button>
            </div>
            <style>{`
                body { overflow: hidden !important; }
                #root > *:not(.warning-screen) { filter: blur(5px) grayscale(1); }
            `}</style>
        </div>
    );
}