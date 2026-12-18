// Run npm --prefix tt run html. This export does not change the native TT build.
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

async function build() {
  const root = path.resolve(__dirname, '..');
  const { MANIFEST } = (await import('../src/rug-wash/assets.js')).default;
  const art = {};
  for (const [key, file] of Object.entries(MANIFEST)) {
    // The active atlas and lab floor replace the four legacy fallback images.
    if (key === 'bgPatio' || key.endsWith('_front_clean')) continue;
    const mime = { '.png':'png', '.webp':'webp', '.jpg':'jpeg' }[path.extname(file)];
    if (!mime) throw Error('Unknown image type: ' + file);
    art[file] = 'data:image/' + mime + ';base64,' + fs.readFileSync(path.join(root,'assets',file),'base64');
  }

  const platform = path.join(__dirname,'html-platform.js');
  const result = await esbuild.build({
    entryPoints:[path.join(__dirname,'html.js')], bundle:true, write:false,
    format:'iife', target:'es2020', minify:true, legalComments:'none',
    inject:[platform],
    plugins:[{ name:'offline-rewards', setup(builder) {
      builder.onResolve({filter:/^\.\/rewarded$/},()=>({path:platform}));
    }}]
  });
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#351465">
<title>Rug Wash</title>
<link rel="icon" href="data:,">
<style>
html,body{margin:0;height:100%;overflow:hidden;background:#351465;overscroll-behavior:none}
#stage canvas{display:block;width:100%;height:100%;pointer-events:none}
</style>
</head>
<body>
<div id="rug-wash"></div>
<noscript>Enable JavaScript to play Rug Wash.</noscript>
<script>(function(HTML_ART){${result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')}})(${JSON.stringify(art)})</script>
</body>
</html>`;
  const out = path.join(root,'release','RugWash.html');
  fs.mkdirSync(path.dirname(out),{recursive:true});
  fs.writeFileSync(out,html);
  console.log(out,Buffer.byteLength(html),'bytes');
}

build().catch(error=>{console.error(error);process.exitCode=1});
