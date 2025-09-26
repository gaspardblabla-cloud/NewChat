// Swiftalk V3 - App iOS style
const path = require('path');
const fs = require('fs');
const http = require('http');
const express = require('express');
const WebSocket = require('ws');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server, path: '/ws' });

const PORT = process.env.PORT || 3000;
const UPLOADS = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS)) fs.mkdirSync(UPLOADS, { recursive: true });

let users = []; // {id,pseudo,hash,photoUrl}
let rooms = [{ id: 'general', type:'room', name:'Général', members:[], createdAt: Date.now() }];
let messages = [];

function hash(s){ let h=0; for(let i=0;i<s.length;i++) h=(h*31 + s.charCodeAt(i))>>>0; return h.toString(16); }

app.use(cors());
app.use(express.json({limit:'10mb'}));
app.use('/uploads', express.static(UPLOADS));

const storage = multer.diskStorage({
  destination: (req,file,cb)=>cb(null, UPLOADS),
  filename: (req,file,cb)=> cb(null, Date.now() + '_' + file.originalname.replace(/[^a-zA-Z0-9_\.]/g,'_'))
});
const upload = multer({ storage });

app.post('/api/register', (req,res)=>{
  const { pseudo, password } = req.body||{};
  if (!pseudo || !password) return res.status(400).json({error:'pseudo + password required'});
  if (users.find(u=>u.pseudo.toLowerCase()===pseudo.toLowerCase())) return res.status(409).json({error:'pseudo already exists'});
  const user = { id: uuidv4(), pseudo, hash: hash(password), createdAt: Date.now(), photoUrl:null };
  users.push(user);
  res.json({ ok:true, user });
});
app.post('/api/login', (req,res)=>{
  const { pseudo, password } = req.body||{};
  const u = users.find(x=>x.pseudo.toLowerCase()===String(pseudo||'').toLowerCase());
  if (!u || u.hash !== hash(password||'')) return res.status(401).json({ error:'invalid credentials' });
  res.json({ ok:true, user: u });
});
app.post('/api/upload', upload.single('file'), (req,res)=>{
  if (!req.file) return res.status(400).json({ error:'no file' });
  const url = `/uploads/${req.file.filename}`;
  res.json({ ok:true, url, mime: req.file.mimetype });
});
app.post('/api/profilePhoto', upload.single('file'), (req,res)=>{
  if (!req.file) return res.status(400).json({ error:'no file' });
  const { userId } = req.body;
  const u = users.find(x=>x.id===userId);
  if (!u) return res.status(404).json({ error:'user not found' });
  u.photoUrl = `/uploads/${req.file.filename}`;
  res.json({ ok:true, url:u.photoUrl });
});

// Embedded UI (short sample iOS style)
const ui = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Swiftalk</title>
<style>
body{margin:0;font-family:-apple-system,BlinkMacSystemFont,sans-serif;background:#f2f2f7;height:100vh;display:flex;color:#111}
.sidebar{width:300px;background:#fff;display:flex;flex-direction:column;border-right:1px solid #ddd}
.chat{flex:1;display:flex;flex-direction:column;background:#e5ddd5}
header{padding:12px;background:#fff;display:flex;align-items:center;border-bottom:1px solid #ddd}
header img{width:32px;height:32px;border-radius:50%;margin-right:10px}
.msg{border-radius:20px;padding:10px 14px;max-width:70%;margin:4px 0;animation:pop .2s}
@keyframes pop{from{transform:scale(.9);opacity:.5}to{transform:scale(1);opacity:1}}
.msg.me{background:#dcf8c6;align-self:flex-end}
.msg.other{background:#fff;border:1px solid #ddd}
.avatar{width:40px;height:40px;border-radius:50%;overflow:hidden;background:#eee;display:grid;place-items:center;font-weight:bold}
</style></head>
<body>
<div class="sidebar"><div style="padding:10px;font-weight:bold">Swiftalk</div><div id="threads"></div></div>
<div class="chat"><header><img id="chatAvatar"><div id="chatTitle">Bienvenue</div></header>
<div id="messages" style="flex:1;overflow:auto;padding:10px"></div>
<div style="display:flex;padding:10px"><input id="textInput" style="flex:1;border-radius:20px;border:1px solid #ccc;padding:8px 12px"><button id="sendBtn">➤</button></div></div>
<script>
// Placeholder client JS
</script>
</body></html>`;

app.get('/', (req,res)=> res.send(ui));

const clients = new Map();
function send(ws,obj){ try{ ws.send(JSON.stringify(obj)) }catch{} }
wss.on('connection',(ws)=>{ clients.set(ws,{}); ws.on('close',()=>clients.delete(ws)); });
server.listen(PORT, ()=> console.log('Swiftalk V3 running http://localhost:'+PORT));
