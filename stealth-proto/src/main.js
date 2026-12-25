// The page: wires the engine and the game to the DOM. Game rules live in
// src/game, reusable machinery in src/engine.
import { Input, STICK_RADIUS } from './engine/input.js';
import { createLoop, TICK_HZ } from './engine/loop.js';
import { Screen, Sheet, loadImage } from './engine/screen.js';
import { CFG } from './game/config.js';
import { Game } from './game/game.js';
import { drawGame } from './game/render.js';

const $ = (id) => document.getElementById(id);

const PHASE_LABEL = { calm: '평온', alert: '발각', evasion: '수색' };
const STATE_LABEL = { patrol: '순찰', react: '발견', chase: '추격', converge: '집결', sweep: '수색', goHome: '복귀', hold: '제압' };

function setText(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

async function boot() {
  const [tiles, mori, warden] = await Promise.all(
    ['tiles', 'mori', 'warden'].map((name) => loadImage(`assets/${name}.png`)),
  );
  const art = { tiles: new Sheet(tiles, 16, 16), mori: new Sheet(mori, 16, 24), warden: new Sheet(warden, 16, 24) };

  const game = new Game();
  const screen = new Screen($('view'), CFG.view.w, CFG.view.h);
  const input = new Input();
  input.attach($('app'));
  const opts = { vision: true };

  const stage = $('stage');
  const fit = () => screen.fit(stage.clientWidth, stage.clientHeight);
  new ResizeObserver(fit).observe(stage);
  fit();

  function restart() {
    game.reset();
    input.release();
    $('overlay').hidden = true;
  }
  $('restart').addEventListener('click', restart);
  $('retry').addEventListener('click', restart);
  $('toggle-vision').addEventListener('click', (e) => {
    opts.vision = !opts.vision;
    e.currentTarget.setAttribute('aria-pressed', String(opts.vision));
    setText(e.currentTarget, opts.vision ? '시야 칸 보임' : '시야 칸 숨김');
  });

  function drawHud() {
    const { alert } = game;
    $('hud').dataset.phase = alert.phase;
    $('phase').dataset.phase = alert.phase;
    setText($('phase'), PHASE_LABEL[alert.phase]);
    $('meter-fill').style.width = `${(alert.value / alert.max) * 100}%`;
    setText($('count'), String(alert.display).padStart(3, '0'));
    setText($('goal'), game.hasLedger ? '장부를 챙겼습니다. 출구로 나가세요.' : '장부를 챙겨 출구로 나가세요.');
    setText($('guards'), game.guards.map((g) => `등지기 ${g.id} ${STATE_LABEL[g.state]}`).join(' · '));

    if (game.state !== 'play' && $('overlay').hidden) {
      const caught = game.state === 'caught';
      setText($('overlay-title'), caught ? '붙잡혔습니다' : '빠져나왔습니다');
      setText(
        $('overlay-text'),
        caught
          ? `등지기 ${game.caughtBy}에게 잡혔습니다. 등불이 비추는 칸을 밟지 않고 지나가 보세요.`
          : `${(game.tick / TICK_HZ).toFixed(1)}초 걸렸습니다.`,
      );
      $('overlay').hidden = false;
    }

    const { stick } = input;
    $('stick').hidden = !stick.active;
    if (stick.active) {
      const dx = stick.x - stick.ox;
      const dy = stick.y - stick.oy;
      const k = Math.min(1, STICK_RADIUS / Math.max(1, Math.hypot(dx, dy)));
      $('stick').style.left = `${stick.ox}px`;
      $('stick').style.top = `${stick.oy}px`;
      $('knob').style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    }
  }

  createLoop({
    update: () => game.update(input.axis()),
    render: () => {
      drawGame(screen.ctx, game, art, opts);
      drawHud();
    },
  }).start();

  window.__game = game; // handy in the console while tuning
}

boot().catch((err) => {
  $('goal').textContent = `시작하지 못했습니다: ${err.message}`;
});
