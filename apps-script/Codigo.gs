/**
 * RIFA - Natal em Comunidade (Versão 8)
 * 100% compatível com a versão 7 que já está rodando + suporte à aba "Sorteios".
 *
 * Como publicar (OPCIONAL — o site e a tela de sorteio já funcionam com a v7 online!):
 * 1. Abra a Planilha Google > Extensões > Apps Script
 * 2. Substitua o código mantendo sua SENHA_ADMIN atual
 * 3. Clique em: Implantar > Gerenciar implantações > lápis > Versão: "Nova versão" > Implantar
 *    (Executar como: Eu | Quem pode acessar: Qualquer pessoa)
 *
 * Coluna F da aba "Rifa": guarda "Sim" quando o pagamento foi confirmado.
 * Nova aba "Sorteios": registra automaticamente os ganhadores quando clicar em "Salvar na planilha".
 */
const ABA = 'Rifa';
const ABA_SORTEIOS = 'Sorteios';
const TOTAL_PADRAO = 400;
const VERSAO = 8; // aparece na URL do script para conferir se a implantação está atualizada
const SENHA_ADMIN = 'TROQUE_PELA_SUA_SENHA'; // Mantenha a mesma senha da sua planilha antes de publicar
const SAL = 'rifa-nsf-2026';
const MAX_TENTATIVAS = 5; // erros de PIN/senha antes de bloquear por 15 minutos

function total_() {
  const v = PropertiesService.getScriptProperties().getProperty('TOTAL');
  return v ? Number(v) : TOTAL_PADRAO;
}

function aba_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(ABA);
  if (!s) {
    s = ss.insertSheet(ABA);
    s.appendRow(['Número', 'Nome', 'Telefone', 'Data', 'PIN (criptografado)', 'Pago']);
  }
  if (s.getRange(1, 6).getValue() === '') s.getRange(1, 6).setValue('Pago');
  return s;
}

function abaSorteios_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(ABA_SORTEIOS);
  if (!s) {
    s = ss.insertSheet(ABA_SORTEIOS);
    s.appendRow(['Data/Hora', 'Prêmio', 'Número', 'Ganhador', 'Telefone', 'Pagos na Urna', 'Código Auditoria']);
  }
  return s;
}

function linhas_() {
  const v = aba_().getDataRange().getValues();
  v.shift();
  return v.filter(r => r[0] !== '');
}

function saida_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function digitos_(t) {
  return String(t || '').replace(/\D/g, '');
}

function hash_(tel, pin) {
  const b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, SAL + digitos_(tel) + String(pin));
  return b.map(x => ('0' + (x & 255).toString(16)).slice(-2)).join('');
}

// Conta erros por chave; bloqueia após MAX_TENTATIVAS por 15 minutos (900s)
function bloqueado_(k) { return Number(CacheService.getScriptCache().get(k) || 0) >= MAX_TENTATIVAS; }
function errou_(k) { const c = CacheService.getScriptCache(); c.put(k, String(Number(c.get(k) || 0) + 1), 900); }

// Sem parâmetro: números reservados (sem nomes) e total.
// Com ?d=...: executa uma ação (reserve, mine, admin, setTotal, pay, release, saveDraw, draws).
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.d) {
    try { return saida_(tratar_(JSON.parse(p.d))); }
    catch (err) { return saida_({ ok: false, error: String(err) }); }
  }
  return saida_({ ok: true, taken: linhas_().map(r => Number(r[0])), total: total_(), versao: VERSAO });
}

function doPost(e) {
  return saida_(tratar_(JSON.parse(e.postData.contents)));
}

function tratar_(d) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (d.action === 'reserve') {
      const max = total_();
      const nums = (d.numbers || []).map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= max);
      const pin = String(d.pin || '');
      if (!nums.length || !d.name || digitos_(d.phone).length < 10) return { ok: false, error: 'invalid' };
      if (!/^\d{4}$/.test(pin)) return { ok: false, error: 'pin_invalido' };
      const todas = linhas_();
      const h = hash_(d.phone, pin);
      const antigos = todas.filter(r => digitos_(r[2]) === digitos_(d.phone) && r[4]);
      if (antigos.length && antigos[0][4] !== h) return { ok: false, error: 'pin' };
      const taken = todas.map(r => Number(r[0]));
      const clash = nums.filter(n => taken.includes(n));
      if (clash.length) return { ok: false, error: 'taken', clash: clash, taken: taken };
      const s = aba_();
      nums.forEach(n => s.appendRow([n, String(d.name).slice(0, 80), "'" + String(d.phone).slice(0, 20), new Date(), h, '']));
      return { ok: true };
    }

    if (d.action === 'mine') {
      const dig = digitos_(d.phone), k = 't_' + dig;
      if (bloqueado_(k)) return { ok: false, error: 'locked' };
      const h = hash_(d.phone, d.pin);
      const meus = linhas_().filter(r => digitos_(r[2]) === dig && r[4] === h);
      if (!meus.length) { errou_(k); return { ok: false, error: 'auth' }; }
      CacheService.getScriptCache().remove(k);
      return { ok: true, name: meus[0][1], numbers: meus.map(r => Number(r[0])) };
    }

    // Ações protegidas por senha ADM
    if (bloqueado_('adm')) return { ok: false, error: 'locked' };
    if (String(d.pass || '').trim() !== SENHA_ADMIN.trim()) {
      errou_('adm');
      return { ok: false, error: 'auth' };
    }
    // Zera tentativas erradas quando o ADM acerta a senha
    CacheService.getScriptCache().remove('adm');

    if (d.action === 'admin') {
      return {
        ok: true,
        items: linhas_().map(r => ({
          n: Number(r[0]),
          name: r[1],
          phone: String(r[2]).replace(/^'/, ''),
          date: r[3],
          pago: r[5] === 'Sim'
        }))
      };
    }

    if (d.action === 'setTotal') {
      const t = Number(d.total);
      const maior = Math.max(0, ...linhas_().map(r => Number(r[0])));
      if (!Number.isInteger(t) || t < 10 || t > 1000) return { ok: false, error: 'invalid' };
      if (t < maior) return { ok: false, error: 'min', min: maior };
      PropertiesService.getScriptProperties().setProperty('TOTAL', String(t));
      return { ok: true, total: t };
    }

    if (d.action === 'pay') {
      const s = aba_(), v = s.getDataRange().getValues();
      for (let i = 1; i < v.length; i++) {
        if (Number(v[i][0]) === Number(d.n)) s.getRange(i + 1, 6).setValue(d.pago ? 'Sim' : '');
      }
      return { ok: true };
    }

    if (d.action === 'release') {
      const s = aba_(), v = s.getDataRange().getValues();
      for (let i = v.length - 1; i > 0; i--) {
        if (Number(v[i][0]) === Number(d.n)) s.deleteRow(i + 1);
      }
      return { ok: true };
    }

    if (d.action === 'saveDraw') {
      const n = Number(d.n);
      if (!Number.isInteger(n) || n < 1) return { ok: false, error: 'invalid' };
      const s = abaSorteios_();
      s.appendRow([
        new Date(),
        String(d.premio || 'Prêmio').slice(0, 120),
        n,
        String(d.name || '').slice(0, 80),
        "'" + String(d.phone || '').slice(0, 25),
        Number(d.totalUrna || 0),
        String(d.codigo || '').slice(0, 30)
      ]);
      return { ok: true };
    }

    if (d.action === 'draws') {
      const v = abaSorteios_().getDataRange().getValues();
      v.shift();
      return {
        ok: true,
        draws: v.filter(r => r[2] !== '').map(r => ({
          date: r[0],
          premio: r[1],
          n: Number(r[2]),
          name: r[3],
          phone: String(r[4]).replace(/^'/, ''),
          totalUrna: Number(r[5] || 0),
          codigo: r[6]
        }))
      };
    }

    return { ok: false, error: 'unknown_action' };
  } finally {
    lock.releaseLock();
  }
}
