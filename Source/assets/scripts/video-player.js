// The players for saved videos. Most of this file is the YouTube player, which
// this site's scripts can talk to: ask
// where the video is up to, and jump to a time.
//
// The player is YouTube's own, in a frame, loaded from its no-cookie address.
// A page and a frame from another site cannot touch each other directly; they
// pass messages. The player reports its position in messages, and accepts
// commands such as "seekTo" the same way.
const PLAYER_SITE = 'https://www.youtube-nocookie.com';

/*
 * Puts Facebook's own player for a video in the container. Unlike YouTube's it
 * cannot be asked for its position without running Facebook's script in the
 * page, so notes on these videos carry no times. The size says which shape to
 * fill: without it the player leaves a white gap when the video is another shape.
 */
export function createFacebookPlayer(container, address, { title = 'Video' } = {}) {
  const options = new URLSearchParams({
    href: address,
    width: '1280',
    height: '720',
    show_text: 'false',
  });
  const frame = document.createElement('iframe');
  frame.src = 'https://www.facebook.com/plugins/video.php?' + options;
  frame.title = title;
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  container.replaceChildren(frame);
}

/*
 * Puts a player for the video in the container and returns:
 *   currentTime()        where the video is up to, in seconds
 *   seekTo(seconds)      jump there and play
 *   onTimeChange(tell)   call tell(seconds) whenever the position changes
 */
export function createVideoPlayer(container, videoId, { title = 'Video' } = {}) {
  let position = 0;
  let isConnected = false;
  const listeners = [];

  const options = new URLSearchParams({
    enablejsapi: '1',
    rel: '0',
    playsinline: '1',
    origin: location.origin,
  });

  const frame = document.createElement('iframe');
  frame.src = PLAYER_SITE + '/embed/' + encodeURIComponent(videoId) + '?' + options;
  frame.title = title;
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.referrerPolicy = 'strict-origin-when-cross-origin';

  function send(message) {
    if (frame.contentWindow) frame.contentWindow.postMessage(JSON.stringify(message), PLAYER_SITE);
  }

  // The player only starts reporting once it is told someone is listening.
  // It may not be ready the first time, so keep saying so until it answers.
  frame.addEventListener('load', () => {
    const hello = setInterval(() => {
      if (isConnected || !frame.isConnected) clearInterval(hello);
      else send({ event: 'listening', id: 1, channel: 'widget' });
    }, 250);
  });

  window.addEventListener('message', (event) => {
    if (event.origin !== PLAYER_SITE || event.source !== frame.contentWindow) return;
    let message;
    try {
      message = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
    } catch {
      return;
    }
    isConnected = true;
    const reported = message && message.info && message.info.currentTime;
    if (typeof reported === 'number' && Math.floor(reported) !== Math.floor(position)) {
      position = reported;
      for (const tell of listeners) tell(position);
    } else if (typeof reported === 'number') {
      position = reported;
    }
  });

  container.replaceChildren(frame);

  return {
    currentTime: () => position,
    seekTo(seconds) {
      position = seconds;
      if (!isConnected) {
        // Pressed before the player was ready to listen: load it again, starting there.
        options.set('autoplay', '1');
        options.set('start', String(Math.floor(seconds)));
        frame.src = PLAYER_SITE + '/embed/' + encodeURIComponent(videoId) + '?' + options;
        return;
      }
      send({ event: 'command', func: 'seekTo', args: [seconds, true] });
      send({ event: 'command', func: 'playVideo', args: [] });
      for (const tell of listeners) tell(position);
    },
    onTimeChange(tell) {
      listeners.push(tell);
    },
  };
}
