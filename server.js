const express = require('express');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const JWT_SECRET = process.env.JWT_SECRET || 'CHANGE-ME-before-production-' + require('crypto').randomBytes(24).toString('hex');
const BRAND = 'FREE LANCER JHON';

app.use(express.json({limit:'1mb'}));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

function initialDB() {
  return {
    users: [], products: [], orders: [], commissions: [], withdrawals: [],
    settings: {brand: BRAND, commissionRate: 10, currency: 'BRL', supportEmail: ''}
  };
}
function loadDB() {
  fs.mkdirSync(DATA_DIR, {recursive:true});
  if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, JSON.stringify(initialDB(), null, 2));
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}
let db = loadDB();
function save() { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); }
const id = () => require('crypto').randomUUID();
const now = () => new Date().toISOString();
const safeUser = u => ({id:u.id,name:u.name,email:u.email,role:u.role,referralCode:u.referralCode,createdAt:u.createdAt});
function seed() {
  if (!db.users.some(u=>u.role==='admin')) {
    db.users.push({id:id(),name:'Administrador',email:process.env.ADMIN_EMAIL||'admin@freelancerjhon.com',password:bcrypt.hashSync(process.env.ADMIN_PASSWORD||'Jhon@12345',10),role:'admin',referralCode:'JHONADMIN',createdAt:now()});
    save();
  }
  if (!db.products.length) {
    db.products.push(
      {id:id(),name:'Produto de demonstração',description:'Edite ou remova este produto no painel.',price:29.90,category:'Digital',active:true,createdAt:now()},
      {id:id(),name:'Serviço de demonstração',description:'Exemplo para configurar sua vitrine.',price:49.90,category:'Serviços',active:true,createdAt:now()}
    ); save();
  }
}
seed();

function auth(req,res,next) {
  const token=req.cookies.flj_token;
  if(!token) return res.status(401).json({error:'Faça login para continuar.'});
  try { req.user=jwt.verify(token,JWT_SECRET); next(); }
  catch { res.clearCookie('flj_token'); return res.status(401).json({error:'Sessão expirada. Entre novamente.'}); }
}
const admin=(req,res,next)=> req.user.role==='admin'?next():res.status(403).json({error:'Acesso restrito ao administrador.'});
const cleanEmail=e=>String(e||'').trim().toLowerCase();
const num=n=>Number.isFinite(Number(n))?Number(n):0;

app.get('/api/health',(req,res)=>res.json({ok:true,brand:BRAND}));
app.post('/api/auth/register',async(req,res)=>{
  const {name,email,password,referralCode}=req.body||{};
  if(!name||!email||!password||String(password).length<8) return res.status(400).json({error:'Informe nome, e-mail e senha com pelo menos 8 caracteres.'});
  const e=cleanEmail(email);
  if(db.users.some(u=>u.email===e)) return res.status(409).json({error:'Este e-mail já está cadastrado.'});
  const ref=db.users.find(u=>u.referralCode===String(referralCode||'').trim().toUpperCase());
  const user={id:id(),name:String(name).trim(),email:e,password:await bcrypt.hash(String(password),10),role:'customer',referralCode:Math.random().toString(36).slice(2,10).toUpperCase(),referredBy:ref?ref.id:null,createdAt:now()};
  db.users.push(user); save();
  res.status(201).json({user:safeUser(user)});
});
app.post('/api/auth/login',async(req,res)=>{
  const email=cleanEmail(req.body?.email), password=String(req.body?.password||'');
  const user=db.users.find(u=>u.email===email);
  if(!user||!await bcrypt.compare(password,user.password)) return res.status(401).json({error:'E-mail ou senha inválidos.'});
  const token=jwt.sign({id:user.id,role:user.role},JWT_SECRET,{expiresIn:'7d'});
  res.cookie('flj_token',token,{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',maxAge:7*864e5});
  res.json({user:safeUser(user)});
});
app.post('/api/auth/logout',(req,res)=>{res.clearCookie('flj_token');res.json({ok:true});});
app.get('/api/me',auth,(req,res)=>{const u=db.users.find(x=>x.id===req.user.id); if(!u)return res.status(401).json({error:'Usuário não encontrado.'});res.json({user:safeUser(u)});});

app.get('/api/store/products',(req,res)=>res.json(db.products.filter(p=>p.active)));
app.get('/api/store/referral/:code',(req,res)=>{const u=db.users.find(x=>x.referralCode===String(req.params.code).toUpperCase());res.json({valid:!!u,referrer:u?u.name:null});});

app.post('/api/orders',auth,(req,res)=>{
  const product=db.products.find(p=>p.id===req.body.productId&&p.active);
  if(!product)return res.status(404).json({error:'Produto indisponível.'});
  const order={id:id(),userId:req.user.id,productId:product.id,productName:product.name,amount:product.price,status:'pending',createdAt:now()};
  db.orders.push(order); save(); res.status(201).json({order});
});

app.get('/api/dashboard',auth,admin,(req,res)=>{
  const paid=db.orders.filter(o=>o.status==='paid');
  res.json({
    metrics:{sales:paid.reduce((s,o)=>s+o.amount,0),orders:db.orders.length,customers:db.users.filter(u=>u.role!=='admin').length,commissions:db.commissions.reduce((s,c)=>s+c.amount,0),pendingOrders:db.orders.filter(o=>o.status==='pending').length},
    recentOrders:db.orders.slice(-8).reverse().map(o=>({...o,customer:db.users.find(u=>u.id===o.userId)?.name||'Cliente'}))
  });
});
app.get('/api/admin/users',auth,admin,(req,res)=>res.json(db.users.filter(u=>u.role!=='admin').map(safeUser)));
app.get('/api/admin/products',auth,admin,(req,res)=>res.json(db.products));
app.post('/api/admin/products',auth,admin,(req,res)=>{
  const {name,description,price,category}=req.body||{};
  if(!name||num(price)<=0)return res.status(400).json({error:'Informe nome e preço válido.'});
  const p={id:id(),name:String(name),description:String(description||''),price:num(price),category:String(category||'Geral'),active:true,createdAt:now()};
  db.products.push(p);save();res.status(201).json(p);
});
app.put('/api/admin/products/:id',auth,admin,(req,res)=>{
  const p=db.products.find(x=>x.id===req.params.id);if(!p)return res.status(404).json({error:'Produto não encontrado.'});
  Object.assign(p,{name:String(req.body.name??p.name),description:String(req.body.description??p.description),price:num(req.body.price??p.price),category:String(req.body.category??p.category),active:req.body.active===undefined?p.active:!!req.body.active});save();res.json(p);
});
app.delete('/api/admin/products/:id',auth,admin,(req,res)=>{const p=db.products.find(x=>x.id===req.params.id);if(!p)return res.status(404).json({error:'Produto não encontrado.'});p.active=false;save();res.json({ok:true});});
app.get('/api/admin/orders',auth,admin,(req,res)=>res.json(db.orders.slice().reverse().map(o=>({...o,customer:db.users.find(u=>u.id===o.userId)?.name||'Cliente'}))));
app.patch('/api/admin/orders/:id',auth,admin,(req,res)=>{
  const o=db.orders.find(x=>x.id===req.params.id);if(!o)return res.status(404).json({error:'Pedido não encontrado.'});
  const status=req.body.status;if(!['pending','paid','cancelled'].includes(status))return res.status(400).json({error:'Status inválido.'});
  if(o.status!=='paid'&&status==='paid'){
    const customer=db.users.find(u=>u.id===o.userId);
    if(customer?.referredBy&&!db.commissions.some(c=>c.orderId===o.id)){
      const rate=num(db.settings.commissionRate)/100;
      db.commissions.push({id:id(),orderId:o.id,userId:customer.referredBy,customerId:customer.id,amount:Number((o.amount*rate).toFixed(2)),status:'available',createdAt:now()});
    }
  }
  o.status=status;save();res.json(o);
});
app.get('/api/admin/commissions',auth,admin,(req,res)=>res.json(db.commissions.slice().reverse().map(c=>({...c,affiliate:db.users.find(u=>u.id===c.userId)?.name||'Afiliado'}))));
app.get('/api/admin/withdrawals',auth,admin,(req,res)=>res.json(db.withdrawals.slice().reverse().map(w=>({...w,user:db.users.find(u=>u.id===w.userId)?.name||'Cliente'}))));
app.patch('/api/admin/withdrawals/:id',auth,admin,(req,res)=>{
  const w=db.withdrawals.find(x=>x.id===req.params.id);if(!w)return res.status(404).json({error:'Solicitação não encontrada.'});
  if(!['approved','rejected','paid'].includes(req.body.status))return res.status(400).json({error:'Status inválido.'});
  w.status=req.body.status;w.updatedAt=now();save();res.json(w);
});
app.get('/api/admin/settings',auth,admin,(req,res)=>res.json(db.settings));
app.put('/api/admin/settings',auth,admin,(req,res)=>{
  db.settings.commissionRate=Math.max(0,Math.min(100,num(req.body.commissionRate)));
  db.settings.supportEmail=String(req.body.supportEmail||'');save();res.json(db.settings);
});

app.get('/api/client/summary',auth,(req,res)=>{
  const orders=db.orders.filter(o=>o.userId===req.user.id).slice().reverse();
  const commissions=db.commissions.filter(c=>c.userId===req.user.id);
  const withdrawals=db.withdrawals.filter(w=>w.userId===req.user.id);
  res.json({orders,commissions,withdrawals,available:commissions.filter(c=>c.status==='available').reduce((s,c)=>s+c.amount,0),referralCode:db.users.find(u=>u.id===req.user.id)?.referralCode});
});
app.post('/api/client/withdrawals',auth,(req,res)=>{
  const amount=num(req.body.amount), available=db.commissions.filter(c=>c.userId===req.user.id&&c.status==='available').reduce((s,c)=>s+c.amount,0);
  if(amount<=0||amount>available)return res.status(400).json({error:'Valor inválido ou saldo insuficiente.'});
  const w={id:id(),userId:req.user.id,amount,status:'pending',pixKey:String(req.body.pixKey||''),createdAt:now()};
  if(!w.pixKey)return res.status(400).json({error:'Informe sua chave PIX.'});
  db.withdrawals.push(w);save();res.status(201).json(w);
});

app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'public','index.html')));
app.listen(PORT,'0.0.0.0',()=>console.log(`${BRAND} rodando na porta ${PORT}`));
