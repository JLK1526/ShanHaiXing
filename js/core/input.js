/* 键鼠输入：按住状态 + 单帧触发状态 */
(function (X) {
  'use strict';

  var keys = Object.create(null);
  var mouse = { x: 0, y: 0, left: false, right: false, leftPressed: false, rightPressed: false };
  var canvas = null;
  /* 触屏：摇杆向量 + 动作按钮（仅触摸设备启用） */
  var touch = { active: false, mx: 0, my: 0, attack: false, roll: false, dash: false, potion: false,
                rollPressed: false, dashPressed: false, potionPressed: false };
  var isTouch = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
                ((navigator.maxTouchPoints > 0) && !window.matchMedia);

  var BLOCK = { Space: 1, ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1 };

  function init(el) {
    canvas = el;

    window.addEventListener('keydown', function (e) {
      keys[e.code] = true;
      if (BLOCK[e.code]) e.preventDefault();
    });
    window.addEventListener('keyup', function (e) { keys[e.code] = false; });
    window.addEventListener('blur', function () {
      keys = Object.create(null);
      mouse.left = mouse.right = false;
    });

    function setPos(e) {
      if (!canvas) return;
      var r = canvas.getBoundingClientRect();
      mouse.x = (e.clientX - r.left) * (X.VIEW_W / r.width);
      mouse.y = (e.clientY - r.top) * (X.VIEW_H / r.height);
    }

    canvas.addEventListener('mousedown', function (e) {
      setPos(e);
      if (e.button === 0) { mouse.left = true; mouse.leftPressed = true; }
      if (e.button === 2) { mouse.right = true; mouse.rightPressed = true; }
    });
    window.addEventListener('mouseup', function (e) {
      if (e.button === 0) mouse.left = false;
      if (e.button === 2) mouse.right = false;
    });
    canvas.addEventListener('mousemove', setPos);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    if (isTouch) attachTouch();
  }

  /* 虚拟摇杆与动作按钮：DOM 元素由 index.html 提供 */
  function attachTouch() {
    var layer = document.getElementById('touch-layer');
    if (!layer) return;
    layer.style.display = 'block';
    var stick = document.getElementById('stick-base');
    var knob = document.getElementById('stick-knob');
    var R = 44;
    var origin = { x: 0, y: 0 }, sid = null;

    function moveKnob(e) {
      var t = null;
      for (var i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === sid) { t = e.changedTouches[i]; break; }
      }
      if (!t) return;
      var dx = t.clientX - origin.x, dy = t.clientY - origin.y;
      var len = Math.hypot(dx, dy);
      if (len > R) { dx = dx / len * R; dy = dy / len * R; }
      knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      touch.mx = dx / R; touch.my = dy / R;
    }
    stick.addEventListener('touchstart', function (e) {
      e.preventDefault();
      var t = e.changedTouches[0];
      sid = t.identifier;
      var r = stick.getBoundingClientRect();
      origin.x = r.left + r.width / 2; origin.y = r.top + r.height / 2;
      moveKnob(e);
    }, { passive: false });
    stick.addEventListener('touchmove', function (e) { e.preventDefault(); moveKnob(e); }, { passive: false });
    function endStick(e) {
      for (var i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier !== sid) continue;
        sid = null; touch.mx = touch.my = 0;
        knob.style.transform = 'translate(0,0)';
      }
    }
    stick.addEventListener('touchend', endStick);
    stick.addEventListener('touchcancel', endStick);

    var map = { 'btn-atk': 'attack', 'btn-roll': 'roll', 'btn-dash': 'dash', 'btn-potion': 'potion' };
    Object.keys(map).forEach(function (id) {
      var btn = document.getElementById(id);
      if (!btn) return;
      var key = map[id];
      btn.addEventListener('touchstart', function (e) {
        e.preventDefault();
        touch[key] = true;
        if (key === 'roll') touch.rollPressed = true;
        if (key === 'dash') touch.dashPressed = true;
        if (key === 'potion') touch.potionPressed = true;
        btn.classList.add('pressed');
      }, { passive: false });
      function end() { touch[key] = false; btn.classList.remove('pressed'); }
      btn.addEventListener('touchend', end);
      btn.addEventListener('touchcancel', end);
    });
    touch.active = true;
  }

  /* 打开弹窗/面板时清空按键与鼠标按住状态，避免关闭后角色一直移动或攻击 */
  function reset() {
    keys = Object.create(null);
    mouse.left = mouse.right = false;
    mouse.leftPressed = mouse.rightPressed = false;
    touch.roll = touch.dash = touch.potion = false;
    touch.rollPressed = touch.dashPressed = touch.potionPressed = false;
  }

  function endFrame() {
    mouse.leftPressed = false;
    mouse.rightPressed = false;
    touch.rollPressed = touch.dashPressed = touch.potionPressed = false;
  }

  X.Input = {
    init: init,
    endFrame: endFrame,
    reset: reset,
    down: function (code) { return !!keys[code]; },
    anyDown: function () {
      for (var i = 0; i < arguments.length; i++) if (keys[arguments[i]]) return true;
      return false;
    },
    mouse: mouse,
    touch: touch,
    isTouch: isTouch
  };

})(window.Xian = window.Xian || {});
