// Generate once on the owner's machine, outside both the repo and web root.
// Only a one-way verifier belongs in the hosted PHP copy.
import {randomBytes,createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,realpathSync,writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const root=realpathSync(fileURLToPath(new URL('../',import.meta.url)));
const folder=join(homedir(),'.codex','private-settings','phantabear');
const output=process.argv[2];
assert(output,'Pass a staging folder outside Git');
const stage=realpathSync(resolve(output));
assert(!stage.startsWith(root+'/')&&stage!==root&&stage!==folder);
mkdirSync(folder,{recursive:true,mode:0o700});
const launcher=join(folder,'Player report.html');
if(!existsSync(launcher)){
  const local=randomBytes(32).toString('hex');
  const html='<!doctype html><meta charset="utf-8"><meta name="referrer" content="no-referrer">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; form-action https://phantabear.com/players.php; base-uri \'none\'">'+
    '<title>PhantaBear · Private report</title><style>body{background:#321c30;color:#fff3da;text-align:center;font:18px system-ui;margin:20vh auto;padding:20px}button{border:0;padding:14px 22px;border-radius:20px;background:#ffddac;font:bold 18px system-ui;color:#321c30;cursor:pointer}</style>'+
    '<h1>PhantaBear</h1><form action="https://phantabear.com/players.php" method="post">'+
    '<input type="hidden" autocomplete="off" name="report" value="'+local+'">'+
    '<button>View player report →</button></form><p>Private shortcut · Keep this file on your Mac.</p>';
  writeFileSync(launcher,html,{flag:'wx',mode:0o600});
}
const pass=readFileSync(launcher,'utf8').match(/name="report" value="([a-f0-9]{64})"/)?.[1];
assert(pass,'Check the existing private launcher. Do not overwrite.');
const digest=createHash('sha256').update(pass).digest('hex');
const code=readFileSync(join(root,'deploy','players.php'),'utf8');
assert.equal(code.split('REPORT_DIGEST_PLACEHOLDER').length,2);
writeFileSync(join(stage,'players.php'),code.replace('REPORT_DIGEST_PLACEHOLDER',digest),{mode:0o600});
console.log('Prepared players.php with read-only verifier. Keep the private launcher local.');
