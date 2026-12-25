'use strict';

class WinterMusic {
  constructor(src = '../gentleman.m4a', fallback = '../gentleman.ogg') {
    this.src = new URL(src, document.baseURI).href;
    this.fallback = fallback ? new URL(fallback, document.baseURI).href : '';
    this.fallbackTried = false;
    this.audio = null;
    this.on = false;
    this.onchange = null;
    this.waitingForGesture = false;
    this.unlockEvents = ['pointerdown', 'touchstart', 'touchend', 'pointerup', 'keydown', 'click'];
    this.unlock = (event) => {
      const target = event && event.target;
      // 音乐按钮自己处理点击，避免手势解锁和按钮切换互相打架
      if (target && target.closest && target.closest('#sound, #audio')) return;
      this.enable(true).catch(() => {});
    };
  }
  getAudio() {
    if (this.audio) return this.audio;
    const audio = new Audio(this.src);
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0.6;
    audio.addEventListener('error', () => {
      // 主格式无法播放时（如 iOS 不支持 ogg）换备用格式
      if (!this.fallbackTried && this.fallback) {
        this.fallbackTried = true;
        audio.src = this.fallback;
        audio.load();
        if (this.on) audio.play().catch(() => {});
        return;
      }
      this.on = false;
      this.notify();
    });
    this.audio = audio;
    return audio;
  }
  notify() {
    if (typeof this.onchange === 'function') this.onchange(this.on);
  }
  watchGesture() {
    if (this.waitingForGesture) return;
    this.waitingForGesture = true;
    for (const name of this.unlockEvents)
      window.addEventListener(name, this.unlock, { capture: true, passive: true });
    document.addEventListener('WeixinJSBridgeReady', this.unlock, false);
  }
  unwatchGesture() {
    if (!this.waitingForGesture) return;
    this.waitingForGesture = false;
    for (const name of this.unlockEvents)
      window.removeEventListener(name, this.unlock, { capture: true });
    document.removeEventListener('WeixinJSBridgeReady', this.unlock, false);
  }
  async enable(on) {
    const audio = this.getAudio();
    if (!on) {
      this.unwatchGesture();
      audio.pause();
      this.on = false;
      this.notify();
      return;
    }
    if (this.on && !audio.paused) return;
    try {
      await audio.play();
      this.unwatchGesture();
      this.on = true;
      this.notify();
    } catch (error) {
      // 浏览器拦截自动播放时，等第一次用户交互再播放
      if (error && error.name === 'NotAllowedError') {
        this.watchGesture();
        return;
      }
      this.on = false;
      this.notify();
      throw error;
    }
  }
  async autoplay() {
    try {
      await this.enable(true);
    } catch {
      /* 音频文件无法播放时不阻塞页面 */
    }
    if (!this.on) {
      this.watchGesture();
      if (typeof WeixinJSBridge !== 'undefined') {
        try {
          WeixinJSBridge.invoke('getNetworkType', {}, this.unlock);
        } catch {}
      }
    }
  }
  chime() {}
  async filmAudio() {
    const audio = this.getAudio();
    if (typeof audio.captureStream !== 'function')
      return { stream: new MediaStream(), start: () => {}, close: () => {} };
    const stream = audio.captureStream();
    return { stream, start: () => this.enable(true).catch(() => {}), close: () => {} };
  }
}
