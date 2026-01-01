window.FullscreenEnforcer = function() {
    const { useState, useEffect } = React;
    const [visible, setVisible] = useState(false);
    useEffect(() => {
        const check = () => {
            const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || (window.innerWidth <= 900 && ('ontouchstart' in window || navigator.maxTouchPoints > 0));
            const doc = window.document;
            const docEl = doc.documentElement;
            const requestFullScreen = docEl.requestFullscreen || docEl.mozRequestFullScreen || docEl.webkitRequestFullScreen || docEl.msRequestFullscreen;
            const isFullscreen = !!(doc.fullscreenElement || doc.mozFullScreenElement || doc.webkitFullscreenElement || doc.msFullscreenElement);
            if (isMobile && requestFullScreen && !isFullscreen) setVisible(true); else setVisible(false);
        };
        check();
        const events = ['fullscreenchange', 'webkitfullscreenchange', 'mozfullscreenchange', 'MSFullscreenChange', 'resize'];
        events.forEach(e => window.addEventListener(e, check));
        return () => events.forEach(e => window.removeEventListener(e, check));
    }, []);

    const enterFullscreen = () => {
        const docEl = document.documentElement;
        const requestFullScreen = docEl.requestFullscreen || docEl.mozRequestFullScreen || docEl.webkitRequestFullScreen || docEl.msRequestFullscreen;
        if (requestFullScreen) { requestFullScreen.call(docEl).catch(err => console.log(err)); playSound('click'); }
    };

    if (!visible) return null;
    return (
        <div className="fullscreen-enforcer" onClick={enterFullscreen}>
            <div className="fs-content"><i className="ri-fullscreen-line" style={{fontSize: '4rem', marginBottom: '20px', color: '#ebff00'}}></i><p>Tap anywhere to enter Fullscreen</p></div>
        </div>
    );
}

