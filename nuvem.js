// login, agenda na nuvem e avisos do Lari Vi
import { FIREBASE, CHAVE_AVISOS, DONA } from './config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, setDoc, deleteDoc, onSnapshot, writeBatch, getDocsFromServer, query, limit } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const $ = (i) => document.getElementById(i), app = initializeApp(FIREBASE), auth = getAuth(app);
const fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
// sem internet, o que ela muda fica guardado no celular e sobe sozinho depois
const semTravar = (p) => new Promise((ok, erro) => { p.then(ok, erro); setTimeout(ok, 2500); });
const foto = (d) => ({ id: d.id, exists: d.exists(), data: () => d.data() });
const banco = {
  collection: (c) => ({ onSnapshot: (f, e) => onSnapshot(collection(fs, c), (s) => f({ docs: s.docs.map(foto) }), e) }),
  doc: (p) => { const r = doc(fs, p); return { set: (v) => semTravar(setDoc(r, v)), delete: () => semTravar(deleteDoc(r)), onSnapshot: (f, e) => onSnapshot(r, (s) => f(foto(s)), e) }; },
};
const embaralha = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const diz = (t) => { $('l-msg').textContent = t; };
$('l-entrar').onclick = async () => {
  const g = new GoogleAuthProvider(); g.setCustomParameters({ prompt: 'select_account' }); diz('');
  try { await signInWithPopup(auth, g); } catch (e) {
    if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') return signInWithRedirect(auth, g);
    if (!/closed-by-user|cancelled/.test(e.code || '')) diz('Não consegui entrar. Confere a internet e tenta de novo.');
  }
};
onAuthStateChanged(auth, async (u) => {
  if (u && await embaralha(u.email.toLowerCase()) !== DONA) { await signOut(auth); diz('Esse app é só da Lari. Entra com o seu e-mail pessoal.'); u = null; }
  $('login').hidden = !!u; $('l-espera').hidden = true; $('l-entrar').hidden = !!u;
  if (!u) return;
  window.__abreBanco(banco); trazer(); avisos();
});
// primeira vez: traz a agenda montada no Claude
async function trazer() {
  try { if (!(await getDocsFromServer(query(collection(fs, 'ev'), limit(1)))).empty) return; } catch (e) { return; }
  $('trazer').hidden = false;
  $('t-arq').onchange = async (e) => {
    try {
      const j = JSON.parse(await e.target.files[0].text()), L = [];
      for (const c of ['ev', 'tar', 'cfg']) for (const [i, v] of Object.entries(j[c])) L.push([c, i, v]);
      for (let i = 0; i < L.length; i += 400) { const b = writeBatch(fs); L.slice(i, i + 400).forEach(([c, id, v]) => b.set(doc(fs, c, id), v)); await b.commit(); }
      $('trazer').hidden = true;
    } catch (x) { $('t-msg').textContent = 'Não consegui trazer a agenda. Confere o arquivo e tenta de novo.'; }
  };
}
// avisos no celular
async function ligar() {
  if (await Notification.requestPermission() !== 'granted') throw new Error('negou');
  const sw = await navigator.serviceWorker.ready;
  const { getMessaging, getToken } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging.js');
  const token = await getToken(getMessaging(app), { vapidKey: CHAVE_AVISOS, serviceWorkerRegistration: sw });
  const id = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)))].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
  await setDoc(doc(fs, 'avisos', id), { token, em: Date.now() });
  try { localStorage.setItem('lari_avisos', Date.now()); } catch (e) {}
}
function avisos() {
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) || !/Android|iPhone|iPad/.test(navigator.userAgent)) return;
  let quando = 0; try { quando = +localStorage.getItem('lari_avisos') || 0; } catch (e) {}
  if (quando && Notification.permission === 'granted') { if (Date.now() - quando > 7 * 864e5) ligar().catch(() => {}); return; }
  const c = $('avisar'), b = $('a-ligar'); c.hidden = false;
  if (!matchMedia('(display-mode: standalone)').matches) { b.hidden = true; $('a-txt').textContent = 'Primeiro coloque o app na tela inicial: toque nos três pontinhos do Chrome e em "Adicionar à tela inicial". Depois abra por lá.'; return; }
  b.onclick = async () => { b.disabled = true; try { await ligar(); c.hidden = true; } catch (e) { b.disabled = false; $('a-txt').textContent = Notification.permission === 'denied' ? 'As notificações estão bloqueadas. Libere nas configurações do celular, no app Lari Vi.' : 'Não consegui ligar agora. Tenta de novo.'; } };
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
