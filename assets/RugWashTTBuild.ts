// LayaAir loads this editor-only plugin for the ByteDance target, including the Build panel.
@IEditorEnv.regBuildPlugin("bytedancegame")
export class RugWashTTBuild implements IEditorEnv.IBuildPlugin {
    onCollectAssets(_task: IEditorEnv.IBuildTask, assets: Set<IEditorEnv.IAssetInfo>) {
        // The native renderer reads the originals itself. Leave IDE scene dependencies intact.
        for (const asset of assets) {
            if (asset.file.startsWith("resources/rug-wash/")) assets.delete(asset);
        }
    }

    async onCreatePackage(task: IEditorEnv.IBuildTask) {
        const { execFile } = IEditorEnv.require("child_process");
        const args = ["tt/build.cjs", "--ide-output", task.destPath];
        await new Promise<void>((resolve, reject) => {
            const child = execFile("node", args, { cwd: EditorEnv.projectPath, windowsHide: true },
                (error: Error | null, stdout: string, stderr: string) => {
                    if (stdout) task.logger.log(stdout.trim());
                    if (stderr && !error) task.logger.log(stderr.trim());
                    if (error) {
                        reject(new Error("RugWash TT build failed. Check Node, Chrome and npm ci --prefix tt.\n" +
                            error.message + "\n" + stderr));
                        return;
                    }
                    resolve();
                });
            child.stdin.end(JSON.stringify(Array.from(task.exports.files.keys())));
        });
    }
}
