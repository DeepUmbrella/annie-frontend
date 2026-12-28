// Use the same action state as the keyboard. Pointer capture lets the driver
// keep steering with one thumb while firing or changing seats with the other.
(() => {
  const stick = document.querySelector('#stick');
  const thumb = stick.querySelector('i');
  const direction = new Set();
  let dragging = null;
  function steer(e) {
    if (dragging !== e.pointerId) return;
    const rect = stick.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width * 2 - 1;
    const y = (e.clientY - rect.top) / rect.height * 2 - 1;
    const d = Math.hypot(x, y);
    const reach = 30 / Math.max(1, d);
    thumb.style.transform = 'translate(' + x*reach + 'px,' + y*reach + 'px)';
    for (const [key, amount] of [['d',x],['a',-x],['s',y],['w',-y]]) {
      if (d > .16 && amount > .38 * d) {
        if (!direction.has(key)) press(key);
        direction.add(key);
      } else if (direction.delete(key)) {
        held.delete(key);
      }
    }
  }
  function release() {
    for (const key of direction) held.delete(key);
    direction.clear();
    thumb.style.transform = '';
    dragging = null;
  }
  stick.onpointerdown = e => {
    if (dragging !== null) return;
    e.preventDefault();
    stick.setPointerCapture(e.pointerId);
    dragging = e.pointerId;
    steer(e);
  };
  stick.onpointermove = steer;
  stick.onpointerup = stick.onpointercancel = stick.onlostpointercapture = e => {
    if (e.pointerId === dragging) release();
  };
  window.addEventListener('blur', release);

  for (const button of document.querySelectorAll('button[data-input]')) {
    const key = button.dataset.input === 'space' ? ' ' : button.dataset.input;
    button.onpointerdown = e => {
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      button.classList.add('pressed');
      press(key);
    };
    button.onlostpointercapture = button.onpointercancel = button.onpointerup = () => {
      held.delete(key);
      button.classList.remove('pressed');
    };
    button.onclick = e => {
      if (!e.detail) { press(key); held.delete(key); }
    };
    button.oncontextmenu = e => e.preventDefault();
  }
})();
