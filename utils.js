window.room = new WebsimSocket();

window.allCommentersCache = new Set();

// SECURITY CHECKPOINTS
window.verifyAdmin = async function() {
    try {
        const user = await window.websim.getCurrentUser();
        // Strict check against hardcoded owner
        return user && user.username === 'minas_cool';
    } catch (e) {
        console.error("Auth verification failed");
        return false;
    }
};

window.enforceSecurityCheckpoint = async function() {
    try {
        const user = await window.websim.getCurrentUser();
        if (!user) return; // Guests are limited anyway
        
        // Owner bypass
        if (user.username === 'minas_cool') return;

        // Direct server check to bypass local state manipulation
        const bans = await room.collection('banned_user').filter({ banned_username: user.username }).getList();
        
        if (bans && bans.length > 0) {
            // NUCLEAR OPTION: Destroy DOM if ban detected during checkpoint
            document.documentElement.innerHTML = '<body style="background:black;color:red;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;font-family:monospace;font-size:2rem;text-align:center;flex-direction:column"><div>SECURITY CHECKPOINT FAILED</div><div style="font-size:1rem;margin-top:20px;color:#666">TERMINAL LOCKOUT INITIATED</div></body>';
            throw new Error("Security Violation: User is banned");
        }
    } catch (e) {
        if (e.message.includes("Security Violation")) throw e;
        // Swallow network errors to prevent UX degradation
    }
};

window.isSafeUrl = function(url) {
    if (!url) return false;
    try {
        const parsed = new URL(url);
        return ['http:', 'https:', 'blob:'].includes(parsed.protocol);
    } catch (e) {
        return false;
    }
};

const audioCache = {};

window.playSound = function(name) {
    const file = name === 'click' ? 'ui_tap.mp3' : 'ui_success.mp3';
    if (!audioCache[name]) {
        audioCache[name] = new Audio(file);
        audioCache[name].volume = 0.5;
    } else {
        audioCache[name].currentTime = 0;
    }
    audioCache[name].play().catch(e => console.log("Audio play failed", e));
}

window.applyHomoglyphs = function(text) {
    if (!text) return '';
    
    // Homoglyphs to obscure text from basic filters
    const replacements = {
        'a': 'а', 'A': 'А', 'c': 'с', 'C': 'С', 'e': 'е', 'E': 'Е',
        'i': 'і', 'I': 'І', 'k': 'κ', 'K': 'Κ', 'o': 'о', 'O': 'О',
        'p': 'р', 'P': 'Р', 's': 'ѕ', 'S': 'Ѕ', 'u': 'υ', 'U': 'υ',
        'x': 'х', 'X': 'Х', 'y': 'у', 'Y': 'У'
    };
    
    // Target swear words (not slurs) to apply homoglyphs to
    const targets = [
        'fuck', 'shit', 'bitch', 'ass', 'damn', 'crap', 'piss', 'dick', 'cock', 'pussy', 'bastard', 'hell',
        'dumbass'
    ];
    
    let processed = text;
    targets.forEach(target => {
        const regex = new RegExp(target, 'gi');
        processed = processed.replace(regex, (match) => {
            return match.split('').map(char => replacements[char] || char).join('');
        });
    });
    
    return processed;
}

window.viewSessionCache = new Set();
window.trackView = async function(memeId) {
    if (!memeId || window.viewSessionCache.has(memeId)) return;
    window.viewSessionCache.add(memeId);
    try {
        await room.collection('view').create({ meme_id: memeId });
    } catch (e) {
        console.error("Failed to track view", e);
    }
};

window.timeAgo = function(dateParam) {
    if (!dateParam) return '';
    const date = typeof dateParam === 'object' ? dateParam : new Date(dateParam);
    const today = new Date();
    const seconds = Math.round((today - date) / 1000);
    const minutes = Math.round(seconds / 60);
    const hours = Math.round(minutes / 60);
    const days = Math.round(hours / 24);
    const months = Math.round(days / 30);
    const years = Math.round(days / 365);

    if (seconds < 10) return 'just now';
    if (seconds < 60) return `${seconds}s ago`;
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 30) return `${days}d ago`;
    if (months < 12) return `${months}mo ago`;
    return `${years}y ago`;
};

window.checkContentSafety = function(text) {
    if (!text) return { allowed: true, flagged: false };
    
    // Slurs that are strictly forbidden (Hate speech)
    // Note: User requested "doesn't allow slurs" but "allows swears".
    const slurs = [
        'nigger', 'nigga', 'faggot', 'kike', 'dyke', 'tranny', 'shemale', 'beaner', 'chink', 'coon'
    ];
    
    // Phrases that should be allowed but flagged for admin review
    const flags = [
        'kys', 'kill yourself', 'kill u self', 'kill u', 'suicide', 'die in a fire', 
        'hope you die', 'drink bleach', 'slit your', 'cut your', 'hang yourself',
        'bitch', 'dumbass'
    ];
    
    const lower = text.toLowerCase();
    
    // Check slurs - Strict Block
    for (let s of slurs) {
        // Simple includes check, can be improved with regex boundary
        if (lower.includes(s)) {
            return { allowed: false, reason: "Content contains hate speech or slurs." };
        }
    }
    
    // Check flags - Allow but Flag
    for (let f of flags) {
        if (lower.includes(f)) {
            return { allowed: true, flagged: true, reason: "Content flagged for harassment/threats." };
        }
    }
    
    return { allowed: true, flagged: false };
}

