window.StandaloneViewer = function({ meme }) {
    if (!meme) return <div style={{display:'flex', justifyContent:'center', alignItems:'center', height:'100vh', width:'100vw', background:'black', color:'#888', fontFamily:'monospace'}}>Loading...</div>;

    const isVideo = meme.type && meme.type.startsWith('video/');

    return (
        <div style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, 
            background: 'black', display: 'flex', justifyContent: 'center', alignItems: 'center',
            zIndex: 99999
        }}>
            {isVideo ? (
                <CustomVideoPlayer src={meme.url} />
            ) : (
                <img src={meme.url} style={{maxWidth:'100%', maxHeight:'100%', objectFit:'contain'}} />
            )}
        </div>
    );
}

