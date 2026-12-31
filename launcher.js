const { spawn, exec } = require('child_process');
const http = require('http');
const path = require('path');

const rootDir = __dirname;
const serverDir = path.join(rootDir, 'server');
const clientDir = path.join(rootDir, 'client');

console.log('Menyalakan E-SIS Sekolah Dasar (Backend + Frontend)...');

const serverProc = spawn('node', ['src/index.js'], {
  cwd: serverDir,
  env: { ...process.env, AUTO_SHUTDOWN: 'true' },
  stdio: 'inherit',
});

const clientProc = spawn('cmd', ['/c', 'npm', 'run', 'dev'], {
  cwd: clientDir,
  stdio: 'inherit',
});

let cleanedUp = false;
function shutdownAll() {
  if (cleanedUp) return;
  cleanedUp = true;
  console.log('\nMenghentikan semua server E-SIS...');
  if (clientProc.pid) {
    exec(`taskkill /pid ${clientProc.pid} /T /F`, () => {
      if (serverProc.pid) {
        exec(`taskkill /pid ${serverProc.pid} /T /F`, () => process.exit(0));
      } else {
        process.exit(0);
      }
    });
  } else {
    process.exit(0);
  }
}

serverProc.on('exit', () => {
  shutdownAll();
});

process.on('SIGINT', shutdownAll);
process.on('SIGTERM', shutdownAll);

// Poll Vite port 5173, then open browser
let opened = false;
const pollTimer = setInterval(() => {
  if (opened) return;
  const req = http.get('http://localhost:5173', (res) => {
    res.resume();
    if (!opened) {
      opened = true;
      clearInterval(pollTimer);
      console.log('Aplikasi siap! Membuka http://localhost:5173/ di browser...');
      exec('start http://localhost:5173/');
    }
  });
  req.on('error', () => {
    // Wait until Vite is ready
  });
  req.end();
}, 800);
