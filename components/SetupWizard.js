window.SetupWizard = function({ setViewMode }) {
    const { useState, useEffect, useMemo } = React;
    const [isOpen, setIsOpen] = useState(false);
    const [step, setStep] = useState(0);
    const [actionCompleted, setActionCompleted] = useState(false);
    const [canSkip, setCanSkip] = useState(false);

    useEffect(() => {
        const completed = localStorage.getItem('wizard_completed');
        if (completed) setCanSkip(true);
    }, []);

    const steps = [
        {
            title: "Welcome to Meme Stash",
            icon: "ri-home-smile-2-fill",
            desc: "Your ultimate chaotic collection. Here's a quick guide to some hidden features you might miss.",
        },
        {
            title: "Smart Filters",
            icon: "ri-filter-3-fill",
            desc: "See those stats at the top? (ALL | IMG | VID). Tap them to filter the feed instantly.",
        },
        {
            title: "View Layouts",
            icon: "ri-layout-masonry-fill",
            desc: "Customize your grid! Use the buttons in the header to switch between Masonry, Standard Grid, or compact Phone view.",
        },
        {
            title: "Community Favorites",
            icon: "ri-trophy-fill",
            desc: "Check out the Hall of Fame! Click the Trophy icon in the header right now to see the top rated memes.",
            interactive: true,
            targetId: 'favorites-mode-btn',
            thumbnailMode: false
        },
        {
            title: "Reels Mode",
            icon: "ri-smartphone-line",
            desc: "Doomscrolling enabled! Click the Film icon in the header right now to try it out.",
            interactive: true,
            targetId: 'reels-mode-btn',
            thumbnailMode: true,
            yOffset: 0,
            xOffset: 0
        },
        {
            title: "Enhanced Interactions",
            icon: "ri-chat-follow-up-fill",
            desc: "Tap any meme to view details. You can now REPLY to comments, Like/Dislike them, and get notified in real-time when someone interacts with you!",
        },
        {
            title: "Public Stash",
            icon: "ri-download-cloud-2-fill",
            desc: "Everything here is public. Download any meme instantly in high quality by tapping the download button. No watermarks, no sign-ups, no BS.",
        },
        {
            title: "Community Rules",
            icon: "ri-shield-check-fill",
            desc: "1. No Racism or Hate Speech. 2. Do not spam comments. 3. Don't be a bitch. Violators will be warned or banned by the admin (minas_cool). Have fun!",
        }
    ];

    useEffect(() => {
        setActionCompleted(false);
    }, [step]);

    useEffect(() => {
        // Always show the wizard on load, after a slight delay
        const timer = setTimeout(() => setIsOpen(true), 1500);
        return () => clearTimeout(timer);
    }, []);

    const handleClose = () => {
        setIsOpen(false);
        if (window.playSound) window.playSound('click');
    };

    const finishWizard = () => {
        localStorage.setItem('wizard_completed', 'true');
        handleClose();
    };

    const handleNext = () => {
        // If we are moving away from Community Favorites (Step 3), force view back to grid
        if (step === 3 && setViewMode) {
            setViewMode('grid');
        }

        if (step < steps.length - 1) {
            setStep(s => s + 1);
            if (window.playSound) window.playSound('click');
        } else {
            finishWizard();
        }
    };
    
    const handlePrev = () => {
        if (step > 0) {
            setStep(s => s - 1);
            if (window.playSound) window.playSound('click');
        }
    };

    // Handle interactive steps
    useEffect(() => {
        const currentStep = steps[step];
        
        // Z-Index Elevation for Header elements
        const header = document.querySelector('.header');
        if (header && currentStep.interactive && currentStep.targetId) {
            const t = document.getElementById(currentStep.targetId);
            if (t && header.contains(t)) {
                header.classList.add('elevated-z-index');
            }
        }

        if (currentStep.interactive && currentStep.targetId) {
            const el = document.getElementById(currentStep.targetId);
            if (el) {
                el.classList.add('tutorial-highlight');
                if (currentStep.thumbnailMode) el.classList.add('red-highlight');
                
                const clickHandler = () => {
                    // Allow advancement now
                    setActionCompleted(true);
                    
                    // Logic: If step is Community Favorites (Index 3), DO NOT auto-advance.
                    // User must click "Next" manually after checking it out.
                    if (step === 3) {
                         if (window.playSound) window.playSound('click');
                    } else {
                        // For other steps, auto-advance
                        if (step < steps.length - 1) {
                            setStep(s => s + 1);
                            if (window.playSound) window.playSound('click');
                        } else {
                            finishWizard();
                        }
                    }
                };
                
                el.addEventListener('click', clickHandler);
                
                return () => {
                    el.classList.remove('tutorial-highlight');
                    if (currentStep.thumbnailMode) el.classList.remove('red-highlight');
                    el.removeEventListener('click', clickHandler);
                    if (header) header.classList.remove('elevated-z-index');
                };
            }
        }
        
        // Cleanup header z-index on unmount of effect (step change)
        return () => {
            if (header) header.classList.remove('elevated-z-index');
        };
    }, [step]);

    // Clickbait Arrows Logic
    const [targetPos, setTargetPos] = useState(null);
    const [screenSize, setScreenSize] = useState({ w: 0, h: 0 });
    
    useEffect(() => {
        const currentStep = steps[step];
        if (currentStep.thumbnailMode && currentStep.targetId) {
            const updatePos = () => {
                const el = document.getElementById(currentStep.targetId);
                if (el) {
                    const rect = el.getBoundingClientRect();
                    setTargetPos({ 
                        x: rect.left + rect.width / 2 + (currentStep.xOffset || 0), 
                        y: rect.top + rect.height / 2 + (currentStep.yOffset || 0) 
                    });
                    setScreenSize({ w: window.innerWidth, h: window.innerHeight });
                }
            };
            updatePos();
            window.addEventListener('resize', updatePos);
            window.addEventListener('scroll', updatePos, true);
            return () => {
                window.removeEventListener('resize', updatePos);
                window.removeEventListener('scroll', updatePos, true);
            };
        } else {
            setTargetPos(null);
        }
    }, [step]);

    const arrows = useMemo(() => {
        const isMobile = window.innerWidth <= 600;
        return Array.from({ length: 45 }).map((_, i) => ({
            id: i,
            angle: Math.random() * Math.PI * 2,
            dist: (isMobile ? 120 : 200) + Math.random() * (isMobile ? 50 : 180), 
            // Made bigger on mobile per request
            scale: (isMobile ? 1.5 : 1.5) + Math.random() * (isMobile ? 1.2 : 2.0),
            delay: 0
        }));
    }, []);

    if (!isOpen) return null;

    const current = steps[step];
    const isInteractive = !!current.interactive;

    return (
        <>
            {current.thumbnailMode && targetPos && (
                <div className="clickbait-layer">
                    <div className="red-circle-marker" style={{
                        left: targetPos.x,
                        top: targetPos.y
                    }}></div>
                    
                    {arrows.map(arrow => {
                        const x = targetPos.x + Math.cos(arrow.angle) * arrow.dist;
                        const y = targetPos.y + Math.sin(arrow.angle) * arrow.dist;
                        const rotation = (arrow.angle * 180 / Math.PI) + 180;
                        
                        return (
                            <div key={arrow.id} className="clickbait-arrow" style={{
                                left: x,
                                top: y,
                                transform: `translate(-50%, -50%) rotate(${rotation}deg) scale(${arrow.scale})`,
                            }}>➜</div>
                        );
                    })}
                    
                    <img src="soyjack.png" className="soyjak-overlay" style={{ left: targetPos.x, top: targetPos.y }} />
                </div>
            )}
            <div className={`wizard-overlay ${isInteractive ? 'interactive' : ''}`}>
                <div className="wizard-card">
                {canSkip && <button className="wizard-skip-corner" onClick={handleClose}>Skip</button>}
                <div className="wizard-progress-bar">
                    <div className="progress-fill" style={{ width: `${((step + 1) / steps.length) * 100}%` }}></div>
                </div>
                
                <div className="wizard-icon-wrapper">
                    <i className={current.icon}></i>
                </div>
                
                <h2>{current.title}</h2>
                <p>{current.desc}</p>

                <div className="wizard-dots">
                    {steps.map((_, i) => (
                        <div key={i} className={`wizard-dot ${i === step ? 'active' : ''}`} onClick={() => setStep(i)} />
                    ))}
                </div>

                <div className="wizard-actions">
                    {step > 0 ? (
                        <button className="wizard-btn secondary" onClick={handlePrev}>Back</button>
                    ) : (
                        <button 
                            className="wizard-btn secondary" 
                            onClick={handleClose}
                            style={{visibility: canSkip ? 'visible' : 'hidden'}}
                        >
                            Skip
                        </button>
                    )}
                    <button 
                        className="wizard-btn primary" 
                        onClick={() => {
                            if (!current.interactive || actionCompleted) handleNext();
                        }}
                        style={{ 
                            opacity: (current.interactive && !actionCompleted) ? 0.5 : 1, 
                            cursor: (current.interactive && !actionCompleted) ? 'not-allowed' : 'pointer' 
                        }}
                        disabled={current.interactive && !actionCompleted}
                    >
                        {step === steps.length - 1 ? "Let's Go!" : ((current.interactive && !actionCompleted) ? "Tap the Highlighted Icon" : "Next")}
                    </button>
                </div>
            </div>
            </div>
            <style>{`
                .wizard-overlay {
                    position: fixed; top: 0; left: 0; right: 0; bottom: 0;
                    background: rgba(0,0,0,0.6);
                    z-index: 30000;
                    display: flex; align-items: center; justify-content: center;
                    animation: fadeIn 0.3s ease;
                    transition: background 0.3s;
                }
                .wizard-overlay.interactive {
                    background: rgba(0,0,0,0.2);
                    pointer-events: none;
                }
                .wizard-overlay.interactive .wizard-card {
                    pointer-events: auto;
                    transform: translateY(100px); /* Move down slightly to clear header */
                }
                .wizard-card {
                    background: #111;
                    border: 1px solid #333;
                    border-radius: 24px;
                    padding: 50px 30px 40px;
                    max-width: 400px;
                    width: 90%;
                    text-align: center;
                    box-shadow: 0 20px 60px rgba(0,0,0,0.5);
                    animation: slideUp 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
                    position: relative;
                    overflow: hidden;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    z-index: 20; /* Ensure card is above clickbait arrows if they were inside */
                }
                .wizard-progress-bar {
                    position: absolute; top: 0; left: 0; right: 0; height: 4px; background: #222;
                }
                .wizard-skip-corner {
                    position: absolute;
                    top: 15px;
                    right: 20px;
                    background: transparent;
                    border: none;
                    color: #666;
                    font-family: var(--font-mono);
                    font-size: 0.8rem;
                    cursor: pointer;
                    z-index: 10;
                    text-transform: uppercase;
                    font-weight: 700;
                    letter-spacing: 0.05em;
                }
                .wizard-skip-corner:hover {
                    color: white;
                }
                .progress-fill {
                    height: 100%; background: var(--accent); transition: width 0.3s ease;
                }
                .wizard-icon-wrapper {
                    width: 80px; height: 80px;
                    background: rgba(235, 255, 0, 0.1);
                    border-radius: 50%;
                    display: flex; align-items: center; justify-content: center;
                    margin-bottom: 24px;
                    border: 1px solid var(--accent);
                    box-shadow: 0 0 20px rgba(235, 255, 0, 0.2);
                }
                .wizard-icon-wrapper i {
                    font-size: 2.5rem;
                    color: var(--accent);
                }
                .wizard-card h2 {
                    font-size: 1.8rem;
                    margin-bottom: 12px;
                    color: white;
                    font-weight: 700;
                    letter-spacing: -0.02em;
                    font-family: var(--font-display);
                }
                .wizard-card p {
                    color: #aaa;
                    margin-bottom: 30px;
                    line-height: 1.6;
                    font-family: var(--font-mono);
                    font-size: 0.95rem;
                }
                .wizard-dots {
                    display: flex; gap: 8px; margin-bottom: 30px;
                }
                .wizard-dot {
                    width: 8px; height: 8px; border-radius: 50%;
                    background: #333; transition: all 0.3s; cursor: pointer;
                }
                .wizard-dot.active {
                    background: var(--accent); transform: scale(1.4);
                }
                .wizard-actions {
                    display: flex; gap: 12px; width: 100%;
                }
                .wizard-btn {
                    flex: 1;
                    padding: 14px; border-radius: 12px; font-weight: 700;
                    cursor: pointer; border: none; font-family: var(--font-display);
                    text-transform: uppercase; letter-spacing: 0.05em;
                    transition: all 0.2s; font-size: 0.9rem;
                }
                .wizard-btn.primary {
                    background: var(--accent); color: black;
                }
                .wizard-btn.primary:hover {
                    opacity: 0.9; transform: translateY(-2px);
                }
                .wizard-btn.secondary {
                    background: #222; color: white;
                }
                .wizard-btn.secondary:hover {
                    background: #333;
                }
                /* Global highlight style applied to target elements */
                .tutorial-highlight {
                    position: relative;
                    z-index: 40005 !important;
                    box-shadow: 0 0 0 2px #ffffff, 0 0 20px #00ffff !important;
                    animation: pulseHighlight 0.6s infinite alternate !important;
                    border-radius: 8px;
                    outline: 3px solid #00ffff !important;
                    background-color: transparent !important;
                    transform: scale(1.3) translateZ(0);
                    pointer-events: auto !important;
                }
                .red-highlight {
                     animation: none !important;
                     box-shadow: none !important;
                     outline: none !important;
                }
                .clickbait-layer {
                    position: fixed; inset: 0; pointer-events: none; z-index: 40000;
                    overflow: hidden;
                }
                .clickbait-arrow {
                    position: absolute;
                    color: #ff0000;
                    font-size: 4rem;
                    line-height: 1;
                    font-weight: 900;
                    text-shadow: 4px 4px 0 black;
                    filter: drop-shadow(0 0 8px rgba(0,0,0,0.8));
                    z-index: 10;
                }
                .red-circle-marker {
                    position: absolute;
                    width: 90px; height: 90px;
                    border: 10px solid red;
                    border-radius: 50%;
                    transform: translate(-50%, -50%);
                    pointer-events: none;
                    box-shadow: 0 0 50px red, inset 0 0 20px red;
                    z-index: 20;
                }
                .soyjak-overlay {
                    position: absolute;
                    width: 350px;
                    max-width: 80vw;
                    height: auto;
                    transform: translate(-50%, -35%) rotate(-15deg);
                    pointer-events: none;
                    z-index: 30;
                    filter: drop-shadow(0 10px 20px rgba(0,0,0,1));
                }
                @media (max-width: 600px) {
                    .soyjak-overlay {
                        width: 150px;
                        transform: translate(-40%, -35%) rotate(-15deg);
                    }
                    .clickbait-arrow {
                        font-size: 1.5rem;
                    }
                }
                @keyframes pulseHighlight {
                    0% { box-shadow: 0 0 0 4px #ffffff, 0 0 20px #00ffff; transform: scale(1.2); }
                    100% { box-shadow: 0 0 0 10px #ffffff, 0 0 60px #00ffff; transform: scale(1.4); }
                }
            `}</style>
        </>
    );
}