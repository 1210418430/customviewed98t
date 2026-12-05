// 油猴脚本日志收集服务（只监听 127.0.0.1，只往桌面固定文件追加文本）
// 用法：双击「启动日志服务.bat」，或手动 node log-server.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = 9527;
const DESKTOP = path.join(os.homedir(), 'Desktop');
const FILE = path.join(DESKTOP, 'userscript-log.txt');
const MAX_BYTES = 20 * 1024 * 1024; // 超过 20MB 自动轮转一份

function ensureFile() {
    try {
        if (!fs.existsSync(DESKTOP)) fs.mkdirSync(DESKTOP, { recursive: true });
        if (!fs.existsSync(FILE)) fs.writeFileSync(FILE, '');
    } catch (e) {
        console.error('创建日志文件失败:', e.message);
    }
}

function rotateIfNeeded() {
    try {
        const st = fs.statSync(FILE);
        if (st.size > MAX_BYTES) {
            fs.renameSync(FILE, FILE.replace(/\.txt$/, '-' + Date.now() + '.txt'));
            fs.writeFileSync(FILE, '');
        }
    } catch (e) {}
}

ensureFile();

const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');

    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

    if (req.url === '/ping') {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        return res.end('ok:' + FILE);
    }

    if (req.method === 'POST' && req.url === '/log') {
        let body = '';
        req.on('data', c => {
            body += c;
            if (body.length > 8 * 1024 * 1024) req.destroy();
        });
        req.on('end', () => {
            try {
                rotateIfNeeded();
                fs.appendFile(FILE, body, () => {});
            } catch (e) {}
            res.writeHead(200); res.end('ok');
        });
        return;
    }

    if (req.url === '/clear') {
        try { fs.writeFileSync(FILE, ''); } catch (e) {}
        res.writeHead(200); return res.end('ok');
    }

    res.writeHead(404); res.end('not found');
});

server.on('error', (e) => {
    if (e.code === 'EADDRINUSE') {
        console.log('端口 ' + PORT + ' 已被占用（服务可能已经在跑）');
    } else {
        console.log('启动失败:', e.message);
    }
});

server.listen(PORT, '127.0.0.1', () => {
    console.log('==========================================');
    console.log(' 日志服务已启动');
    console.log(' 监听: http://127.0.0.1:' + PORT);
    console.log(' 文件: ' + FILE);
    console.log(' 关掉这个窗口即停止');
    console.log('==========================================');
});
