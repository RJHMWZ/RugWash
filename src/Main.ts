import { startRugWash } from "./rug-wash/game";
import { bindViewport } from "./rug-wash/viewport";
import { markup, styles } from "./rug-wash/hud";

@Laya.regClass()
export class Main extends Laya.Script {
    private host: HTMLDivElement;
    private surface: HTMLElement;
    private canvas: HTMLCanvasElement;
    private originalParent: Node;
    private originalNextSibling: Node | null;
    private originalCanvasStyle: string | null;
    private originalStageSettings: {
        alignH: string;
        alignV: string;
        scaleMode: string;
        screenMode: string;
        autoResize: boolean;
        retina: boolean;
    };
    private playfield: Laya.Sprite;
    private bitmap: Laya.Texture2D;
    private texture: Laya.Texture;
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
        this.surface = this.host.querySelector("#stage");

        this.canvas = Laya.Render.canvas;
        this.originalParent = this.canvas.parentNode;
        this.originalNextSibling = this.canvas.nextSibling;
        this.originalCanvasStyle = this.canvas.getAttribute("style");
        this.canvas.style.cssText = "position:absolute;left:0;top:0;pointer-events:none";
        this.surface.append(this.canvas);

        const stage = Laya.stage;
        this.originalStageSettings = {
            alignH: stage.alignH,
            alignV: stage.alignV,
            scaleMode: stage.scaleMode,
            screenMode: stage.screenMode,
            autoResize: stage.screenAdaptationEnabled,
            retina: Laya.Config.useRetinalCanvas
        };
        stage.screenAdaptationEnabled = false;
        stage.screenMode = Laya.Stage.SCREEN_NONE;
        stage.scaleMode = Laya.Stage.SCALE_FULL;
        stage.alignH = Laya.Stage.ALIGN_LEFT;
        stage.alignV = Laya.Stage.ALIGN_TOP;
        Laya.Config.useRetinalCanvas = true;

        this.playfield = this.owner.addChild(new Laya.Sprite());
        this.playfield.name = "RugWashPlayfield";
        this.input = new AbortController();
        bindViewport(this.host, this.input.signal);
        this.game = startRugWash(this.host, this.surface, this.present.bind(this), this.input.signal);
    }

    onUpdate(): void {
        // Compose the original Canvas 2D frame before Laya renders the playfield sprite.
        this.game?.frame(performance.now());
    }

    onDestroy(): void {
        if (!this.host) return;

        this.input.abort();
        this.game.dispose();
        this.playfield.destroy();
        this.texture?.destroy();
        this.bitmap?.destroy();
        this.originalParent.insertBefore(this.canvas, this.originalNextSibling);
        if (this.originalCanvasStyle === null) this.canvas.removeAttribute("style");
        else this.canvas.setAttribute("style", this.originalCanvasStyle);
        this.host.remove();

        const stage = Laya.stage;
        const settings = this.originalStageSettings;
        stage.alignH = settings.alignH;
        stage.alignV = settings.alignV;
        stage.scaleMode = settings.scaleMode;
        stage.screenMode = settings.screenMode;
        stage.screenAdaptationEnabled = settings.autoResize;
        Laya.Config.useRetinalCanvas = settings.retina;
        stage.setScreenSize(Laya.Browser.width, Laya.Browser.height);
    }

    private present(frame: HTMLCanvasElement): void {
        const stage = Laya.stage;
        const bounds = this.surface.getBoundingClientRect();
        const width = Math.round(bounds.width);
        const height = Math.round(bounds.height);
        if (width < 2 || height < 2) return;

        const stageResized = stage.width !== width || stage.height !== height;
        if (stageResized) {
            const pixelRatio = Laya.Browser.pixelRatio;
            stage.setScreenSize(width * pixelRatio, height * pixelRatio);
        }

        const newTexture = !this.bitmap || this.bitmap.width !== frame.width || this.bitmap.height !== frame.height;
        if (newTexture) {
            this.playfield.graphics.clear();
            this.texture?.destroy();
            this.bitmap?.destroy();
            // Canvas 2D provides sRGB pixels, including the already-composited edge colors.
            this.bitmap = new Laya.Texture2D(frame.width, frame.height, Laya.TextureFormat.R8G8B8A8, false, false, true, true);
            this.bitmap.setImageData(frame, true, false);
            this.texture = new Laya.Texture(this.bitmap);
        } else {
            // WebGL2 reserves immutable storage on the first upload.
            const bitmap = this.bitmap as Laya.Texture2D & { _texture: Laya.InternalTexture };
            Laya.LayaGL.textureContext.setTextureSubImageData(bitmap._texture, frame, 0, 0, true, false);
        }
        if (stageResized || newTexture) {
            this.playfield.graphics.clear();
            this.playfield.graphics.drawTexture(this.texture, 0, 0, width, height);
        }
    }
}
