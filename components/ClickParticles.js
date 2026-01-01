window.ClickParticles = function() {
    const { useEffect } = React;
    useEffect(() => {
        const handleClick = (e) => {
            // Prevent particles on inputs and buttons to avoid distraction/blocking
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.closest('button') || e.target.closest('.reaction-bar') || e.target.closest('.comment-bubble')) return;
            
            const count = 8;
            for (let i = 0; i < count; i++) {
                const p = document.createElement('div');
                p.className = 'click-particle';
                p.style.left = e.clientX + 'px';
                p.style.top = e.clientY + 'px';
                const angle = Math.random() * Math.PI * 2;
                const speed = 2 + Math.random() * 4;
                p.style.setProperty('--vx', Math.cos(angle) * speed + 'px');
                p.style.setProperty('--vy', Math.sin(angle) * speed + 'px');
                document.body.appendChild(p);
                setTimeout(() => p.remove(), 600);
            }
        };
        window.addEventListener('click', handleClick);
        return () => window.removeEventListener('click', handleClick);
    }, []);
    return null;
}

