import { startRugWash } from "./rug-wash/game";
import { bindViewport } from "./rug-wash/viewport";
import { markup, styles } from "./rug-wash/hud";

@Laya.regClass()
export class Main extends Laya.Script {
    private host: HTMLDivElement;
    private originalVisibility: string;
    private input: AbortController;
    private game: ReturnType<typeof startRugWash>;

    onStart(): void {
        if (!Laya.Browser.isDomSupported) return;

        this.host = document.createElement("div");
        this.host.id = "rug-wash";
        this.host.lang = "en";
        const stylesheet = document.createElement("style");
        stylesheet.textContent = styles;
        this.host.innerHTML = markup;
        this.host.prepend(stylesheet);
        document.body.append(this.host);
        const surface = this.host.querySelector<HTMLElement>("#stage");

        // Laya drives the game clock. The finished 2D board can be displayed
        // directly without copying every frame into a second WebGL canvas.
        this.originalVisibility = Laya.Render.canvas.style.visibility;
        Laya.Render.canvas.style.visibility = "hidden";
        this.input = new AbortController();
        bindViewport(this.host, this.input.signal);
        this.game = startRugWash(this.host, surface, (frame: HTMLCanvasElement) => {
            if (frame.parentNode === surface) return;
            frame.style.cssText = "display:block;width:100%;height:100%;pointer-events:none";
            surface.append(frame);
        }, this.input.signal);
    }

    onUpdate(): void {
        this.game?.frame(performance.now());
    }

    onDestroy(): void {
        if (!this.host) return;
        this.input.abort();
        this.game.dispose();
        this.host.remove();
        Laya.Render.canvas.style.visibility = this.originalVisibility;
    }
}
