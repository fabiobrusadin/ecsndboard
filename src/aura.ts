import { spectrum } from "./audio";

const BANDS = 36; // specchiate a destra e a sinistra: 72 barre
const GAP = 12;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

/** La corona di barre attorno al bottone. Si ferma da sola quando non c'è nulla da muovere. */
export class Aura {
  color = "#fff";
  private live = false;
  private frame = 0;
  private last = 0;
  private width = 0;
  private height = 0;
  private radius = 0;
  private readonly now = new Float32Array(BANDS);
  private readonly shown = new Float32Array(BANDS);
  private readonly g: CanvasRenderingContext2D;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly button: HTMLElement,
    private readonly onFrame: () => void,
  ) {
    this.g = canvas.getContext("2d")!;
    new ResizeObserver(() => this.resize()).observe(canvas);
  }

  start(): void {
    this.live = true;
    this.wake();
  }

  stop(): void {
    this.live = false;
    this.wake();
  }

  private wake(): void {
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private resize(): void {
    const ratio = Math.min(3, devicePixelRatio || 1);
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    this.radius = this.button.offsetWidth / 2;
    this.canvas.width = this.width * ratio;
    this.canvas.height = this.height * ratio;
    this.g.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.draw();
  }

  private readonly tick = (time: number): void => {
    const dt = Math.min(0.05, (time - this.last) / 1000);
    this.last = time;
    if (this.live) spectrum(this.now);
    else this.now.fill(0);
    let moving = this.live;
    for (let i = 0; i < BANDS; i++) {
      const gap = this.now[i]! - this.shown[i]!;
      const speed = calm.matches ? 3 : gap > 0 ? 30 : 9;
      this.shown[i]! += gap * Math.min(1, dt * speed);
      if (this.shown[i]! > 0.004) moving = true;
    }
    this.draw();
    this.onFrame();
    this.frame = moving ? requestAnimationFrame(this.tick) : 0;
  };

  private draw(): void {
    const { g, width, height } = this;
    if (!width || !height) return; // pagina nascosta
    const inner = this.radius + GAP;
    const reach = Math.min(width, height) / 2 - inner - 8;
    const bars = BANDS * 2;
    g.clearRect(0, 0, width, height);
    g.strokeStyle = this.color;
    g.lineCap = "round";
    g.lineWidth = ((Math.PI * 2 * inner) / bars) * 0.52;
    g.beginPath();
    for (let i = 0; i < bars; i++) {
      const angle = ((i + 0.5) / bars) * Math.PI * 2 + Math.PI / 2; // bassi in basso, acuti in alto
      const outer = inner + 1 + this.shown[i < BANDS ? i : bars - 1 - i]! * reach;
      g.moveTo(width / 2 + Math.cos(angle) * inner, height / 2 + Math.sin(angle) * inner);
      g.lineTo(width / 2 + Math.cos(angle) * outer, height / 2 + Math.sin(angle) * outer);
    }
    g.stroke();
  }
}
