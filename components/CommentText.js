window.CommentText = function({ text }) {
    const { useState } = React;
    const [expanded, setExpanded] = useState(false);
    const LIMIT = 140;

    if (!text) return null;

    if (text.length <= LIMIT) {
        return <div className="comment-text">{text}</div>;
    }

    return (
        <div className="comment-text">
            {expanded ? text : text.slice(0, LIMIT).trim() + '...'}
            <button 
                className="show-more-link" 
                onClick={(e) => { e.stopPropagation(); setExpanded(!expanded); }}
            >
                {expanded ? 'Show less' : 'Show more'}
            </button>
        </div>
    );
};